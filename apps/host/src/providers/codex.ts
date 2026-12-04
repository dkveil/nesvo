import type { CommandRules } from '../workflows/agent-commands';
import type { ProviderToolSubject } from '../inbox-rules/turn-gate';
import { isDeepStrictEqual } from 'node:util';
import { codexProjectOverride, tomlInline } from '../mcp/codex-overrides';
import {
  grantTransport,
  type NativeMcpObservation,
  type ReadonlyMcpApproval,
} from '../mcp/readonly-grants';
import type { VerifyMcpTurn } from '../mcp/service';
import { spawn } from 'node:child_process';
import { providerEnvironment } from './profiles';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { access, readdir, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join, normalize } from 'node:path';
import {
  activityLimits,
  SESSION_CONTROL_NAMESPACE,
  sessionControlToolTitle,
  modelEffortsSchema,
  skillLimits,
  type CodexStatus,
  type ModelEfforts,
  type SkillDiscovery,
  type SkillReference,
  type ProviderUsage,
  type TurnUsage,
  type SessionFailureCause,
} from '@nesvo/contracts';
import {
  terminateGraceMs,
  trackProcessTree,
  wait,
} from '../process/terminate-tree';
import { makeActivity, type ProviderActivity } from './activity';
import {
  inactivityFailure,
  type InactivityWatchdog,
  maxTurnOutputBytes,
  providerInactivityLimit,
  watchInactivity,
} from './inactivity';
import { interleave } from './interleave';
import { readCodexUsage } from './codex-usage';
import { providerDisconnectCause, providerErrorCause } from './failure-cause';
import {
  codexMcpStatus,
  finishNativeMcpCommand,
  mcpStatusMap,
  type NativeMcpAction,
} from './mcp-native';
import {
  codexContextFill,
  codexTokenSnapshot,
  codexTurnUsage,
  type CodexTokenSnapshot,
  type ContextFill,
} from './turn-usage';
import { recordProviderProcess } from '../process/provider-processes';
import type {
  LiveSteerOutcome,
  SessionControlReply,
  SessionControlHandler,
  SessionControlToolDefinition,
} from '../session-control/types';

import { providerQuestion } from './turn-question';
import type { TurnQuestion } from '@nesvo/contracts';

export type CodexEvent =
  | { type: 'question'; questions: TurnQuestion }
  | { type: 'init'; sessionId: string; model: string }
  | { type: 'text'; text: string }
  | { type: 'activity'; text: string }
  | { type: 'tool-activity'; activity: ProviderActivity }
  | {
      type: 'approval';
      approval: {
        id: string;
        kind: 'command' | 'file-change' | 'tool';
        title: string;
        detail: string;
        directory: string | null;
      };
      subject?: ProviderToolSubject;
    }
  | { type: 'approval-resolved'; id: string };

export type CodexResult = {
  status: 'completed' | 'stopped' | 'failed' | 'interrupted';
  error: string | null;
  failureCause?: SessionFailureCause;
  interruption?: 'provider-disconnected';
  processClosureConfirmed?: true;
  limit?: { resetsAt: string | null };
  usage?: TurnUsage;
  structured?: unknown;
  context?: ContextFill;
  compacted?: true;
};

type Executable = { command: string; prefix: string[] };
type RecordValue = Record<string, unknown>;
type ProcessExit = {
  code: number | null;
  signal: NodeJS.Signals | null;
  error: Error | null;
  confirmed: boolean;
};
type OwnedProcess = {
  child: ChildProcessWithoutNullStreams;
  closed: Promise<ProcessExit>;
  stop: () => Promise<void>;
  recordDescendants: () => void;
};

const mcpApprovalFeature = 'tool_call_mcp_elicitation';
const mcpOnlyApprovalPolicy = {
  granular: {
    sandbox_approval: false,
    rules: false,
    request_permissions: false,
    skill_approval: false,
    mcp_elicitations: true,
  },
};
const maxLineBytes = 1024 * 1024;
const maxTextBytes = 2_000_000;
const probeTimeoutMs = 10_000;
const isolatedFeatures = [
  'hooks',
  'plugins',
  'apps',
  'multi_agent',
  'multi_agent_v2',
  'browser_use',
  'browser_use_external',
  'browser_use_full_cdp_access',
  'computer_use',
  'image_generation',
  'in_app_browser',
  'workspace_dependencies',
  'skill_mcp_dependency_install',
  'auth_elicitation',
];
const toolPolicyConfig = (features: readonly string[]) => ({
  web_search: 'disabled',
  ...Object.fromEntries(
    features.map(feature => [`features.${feature}`, false]),
  ),
});
const featuresWithoutHooks = isolatedFeatures.filter(
  feature => feature !== 'hooks',
);
function object(value: unknown): RecordValue | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as RecordValue)
    : null;
}

function safeMessage(value: string): string {
  return value
    .replace(/(?:sk-ant-|sk-)[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[redacted email]')
    .slice(0, 800);
}

function ownProcess(
  executable: Executable,
  args: string[],
  cwd?: string,
  environment?: Readonly<Record<string, string>>,
): OwnedProcess {
  const child = spawn(executable.command, [...executable.prefix, ...args], {
    cwd,
    env: {
      ...providerEnvironment(environment),
      ...(executable.prefix.length > 0 ? { ELECTRON_RUN_AS_NODE: '1' } : {}),
    },
    shell: false,
    windowsHide: true,
    detached: process.platform !== 'win32',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  recordProviderProcess(child.pid, environment);
  let processError: Error | null = null;
  let cleanup: Promise<void> | null = null;
  let hasClosed = false;
  let hasExited = false;
  let closeResolve: (value: ProcessExit) => void;
  const closed = new Promise<ProcessExit>(resolve => {
    closeResolve = resolve;
  });
  child.once('error', error => {
    processError = error;
  });
  child.stdin.on('error', error => {
    if (!hasClosed && (error as NodeJS.ErrnoException).code !== 'EPIPE') {
      processError = error;
      void stop();
    }
  });
  child.stdout.on('error', error => {
    processError = error;
    void stop();
  });
  child.stderr.on('error', error => {
    processError = error;
    void stop();
  });
  const tree = trackProcessTree(child, {
    hasExited: () => hasExited,
    hasClosed: () => hasClosed,
    checkWindowsExitCodes: true,
  });
  function stop(): Promise<void> {
    cleanup ??= (async () => {
      await tree.terminate(closed);
      if (!hasClosed) {
        child.kill('SIGKILL');
        child.stdin.destroy();
        child.stdout.destroy();
        child.stderr.destroy();
        await Promise.race([closed, wait(terminateGraceMs)]);
        if (!hasClosed)
          closeResolve({
            code: null,
            signal: null,
            error: new Error('Codex process did not close after cleanup.'),
            confirmed: false,
          });
      }
    })();
    return cleanup;
  }
  child.once('exit', () => {
    hasExited = true;
    tree.stopTracking();
    void stop();
  });
  child.once('close', (code, signal) => {
    hasClosed = true;
    tree.stopTracking();
    closeResolve({ code, signal, error: processError, confirmed: true });
  });
  return {
    child,
    closed,
    stop,
    recordDescendants: tree.record,
  };
}

async function executablePath(): Promise<Executable | null> {
  const override = process.env.NESVO_CODEX_EXECUTABLE;
  if (override && !isAbsolute(override))
    throw new Error(
      'NESVO_CODEX_EXECUTABLE must be an absolute executable path.',
    );
  const name = process.platform === 'win32' ? 'codex.exe' : 'codex';
  const local = process.env.LOCALAPPDATA;
  const desktopBins: string[] = [];
  if (!override && process.platform === 'win32' && local) {
    const root = join(local, 'OpenAI', 'Codex', 'bin');
    try {
      const versions = await readdir(root, { withFileTypes: true });
      desktopBins.push(
        ...versions
          .filter(entry => entry.isDirectory())
          .map(entry => join(root, entry.name, name)),
      );
    } catch {
      desktopBins.length = 0;
    }
  }
  const pathDirectories = (process.env.PATH ?? '')
    .split(delimiter)
    .filter(Boolean)
    .map(directory => directory.replace(/^"|"$/g, ''));
  const candidates = override
    ? [override]
    : [
        ...pathDirectories.map(directory => join(directory, name)),
        join(homedir(), '.local', 'bin', name),
        join(
          homedir(),
          '.codex',
          'packages',
          'standalone',
          'current',
          'bin',
          name,
        ),
        ...(process.platform === 'win32' && local
          ? [
              join(local, 'Programs', 'OpenAI', 'Codex', 'bin', name),
              ...desktopBins,
            ]
          : []),
        ...(process.platform === 'darwin'
          ? [
              '/Applications/Codex.app/Contents/Resources/codex',
              join(
                homedir(),
                'Applications',
                'Codex.app',
                'Contents',
                'Resources',
                'codex',
              ),
              '/opt/homebrew/bin/codex',
              '/usr/local/bin/codex',
            ]
          : []),
        ...(process.platform === 'linux'
          ? [
              '/usr/local/bin/codex',
              '/usr/bin/codex',
              '/opt/Codex/resources/codex',
            ]
          : []),
        ...(process.platform === 'win32'
          ? pathDirectories.map(directory =>
              join(
                directory,
                'node_modules',
                '@openai',
                'codex',
                'bin',
                'codex.js',
              ),
            )
          : []),
      ];
  for (const candidate of new Set(candidates)) {
    try {
      await access(
        candidate,
        process.platform === 'win32' || /\.(?:mjs|cjs|js)$/i.test(candidate)
          ? constants.F_OK
          : constants.X_OK,
      );
      const resolved = await realpath(candidate);
      if (/\.(?:mjs|cjs|js)$/i.test(resolved))
        return { command: process.execPath, prefix: [resolved] };
      if (process.platform === 'win32' && /\.(?:cmd|bat|ps1)$/i.test(resolved))
        continue;
      return { command: resolved, prefix: [] };
    } catch {
      continue;
    }
  }
  return null;
}

type RpcId = string | number;
type RpcPeer = {
  owned: OwnedProcess;
  request: (method: string, params: RecordValue) => Promise<RecordValue>;
  send: (value: RecordValue) => void;
  failure: Promise<Error>;
  close: () => Promise<ProcessExit>;
  closeIdle: () => Promise<ProcessExit>;
};

class CodexRpcError extends Error {
  readonly code: number | null;

  constructor(message: string, code: unknown) {
    super(message);
    this.code = typeof code === 'number' ? code : null;
  }
}

class CodexDisconnectedError extends Error {
  constructor(
    message: string,
    readonly exit?: ProcessExit,
  ) {
    super(message);
  }
}

function codexRateLimitReset(value: unknown): string | undefined {
  const limits = object(value);
  if (
    limits?.rateLimitReachedType !== 'rate_limit_reached' ||
    (limits.limitId != null && limits.limitId !== 'codex')
  )
    return undefined;
  const exhausted = [object(limits.primary), object(limits.secondary)].filter(
    window =>
      typeof window?.usedPercent === 'number' && window.usedPercent >= 100,
  );
  const timestamps = exhausted.map(window => window?.resetsAt);
  if (
    !timestamps.length ||
    !timestamps.every(reset => typeof reset === 'number')
  )
    return undefined;
  const date = new Date(Math.max(...timestamps) * 1000);
  return Number.isFinite(date.getTime()) &&
    date.getUTCFullYear() >= 0 &&
    date.getUTCFullYear() <= 9999
    ? date.toISOString()
    : undefined;
}

function codexTurnFailureCause(
  error: RecordValue | null,
  resetsAt?: string,
): SessionFailureCause {
  const provider = 'Codex';
  const info = error?.codexErrorInfo;
  const variant = object(info);
  const keys = variant ? Object.keys(variant) : [];
  const category =
    typeof info === 'string' ? info : keys.length === 1 ? keys[0] : undefined;
  const httpStatus =
    category &&
    [
      'httpConnectionFailed',
      'responseStreamConnectionFailed',
      'responseStreamDisconnected',
      'responseTooManyFailedAttempts',
    ].includes(category)
      ? object(variant?.[category])?.httpStatusCode
      : undefined;
  if (category === 'unauthorized' || httpStatus === 401)
    return { kind: 'sign-in-required', provider };
  if (category === 'usageLimitExceeded')
    return {
      kind: 'usage-limit',
      provider,
      limitKind: 'account',
      ...(resetsAt ? { resetsAt } : {}),
    };
  if (category === 'rateLimitExceeded' || httpStatus === 429)
    return { kind: 'usage-limit', provider, limitKind: 'rate' };
  if (category === 'responseStreamDisconnected')
    return providerDisconnectCause(provider);
  return providerErrorCause(provider, category);
}

function codexPeerFailure(error: unknown): CodexResult {
  if (error instanceof CodexDisconnectedError)
    return {
      status: 'interrupted',
      interruption: 'provider-disconnected',
      error: error.message,
      failureCause: providerDisconnectCause('Codex', error.exit),
    };
  return {
    status: 'failed',
    error: safeMessage(
      error instanceof Error ? error.message : 'Codex failed.',
    ),
    failureCause: providerErrorCause(
      'Codex',
      error instanceof CodexRpcError && error.code != null
        ? String(error.code)
        : undefined,
    ),
  };
}

function rpcPeer(
  executable: Executable,
  cwd: string | undefined,
  onMessage: (message: RecordValue) => void,
  disabledServers: string[] | null = [],
  environment?: Readonly<Record<string, string>>,
  overrides: string[] = [],
  features = disabledServers ? isolatedFeatures : featuresWithoutHooks,
): RpcPeer {
  const args = [
    'app-server',
    '--listen',
    'stdio://',
    ...(cwd ? codexProjectOverride(cwd) : []),
    ...overrides,
    ...(disabledServers ? ['-c', 'mcp_servers={}'] : []),
    '-c',
    'web_search="disabled"',
    '-c',
    'notify=[]',
    '-c',
    'allow_login_shell=false',
    ...(disabledServers ?? []).flatMap(name => [
      '-c',
      `mcp_servers.${name}.enabled=false`,
    ]),
    ...features.flatMap(feature => ['--disable', feature]),
  ];
  const owned = ownProcess(executable, args, cwd, environment);
  const pending = new Map<
    RpcId,
    {
      resolve: (value: RecordValue) => void;
      reject: (error: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  let nextId = 0;
  let line = '';
  let bytes = 0;
  let closed = false;
  let failureError: Error | null = null;
  let resolveFailure: (error: Error) => void;
  const failure = new Promise<Error>(resolve => {
    resolveFailure = resolve;
  });
  const fail = (message: string, disconnected = false, exit?: ProcessExit) => {
    if (failureError || closed) return;
    failureError = disconnected
      ? new CodexDisconnectedError(safeMessage(message), exit)
      : new Error(safeMessage(message));
    resolveFailure(failureError);
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(failureError);
    }
    pending.clear();
    void owned.stop();
  };
  const send = (message: RecordValue) => {
    if (closed || failureError)
      throw failureError ?? new Error('Codex connection is closed.');
    const serialized = JSON.stringify(message);
    if (Buffer.byteLength(serialized) > maxLineBytes)
      throw new Error('Codex request exceeded the supported size.');
    owned.child.stdin.write(`${serialized}\n`, error => {
      if (error)
        fail(
          'Codex request delivery failed.',
          ['EPIPE', 'ECONNRESET'].includes(
            (error as NodeJS.ErrnoException).code ?? '',
          ),
        );
    });
  };
  const consume = (serialized: string) => {
    if (!serialized.trim() || closed || failureError) return;
    try {
      const message = object(JSON.parse(serialized) as unknown);
      if (!message)
        throw new Error('Codex returned an invalid protocol message.');
      if (typeof message.method === 'string') {
        onMessage(message);
        return;
      }
      const id = message.id;
      if (
        (typeof id !== 'string' && typeof id !== 'number') ||
        !pending.has(id)
      )
        throw new Error('Codex returned an unknown response ID.');
      const entry = pending.get(id)!;
      pending.delete(id);
      clearTimeout(entry.timer);
      const error = object(message.error);
      if (error)
        entry.reject(
          new CodexRpcError(
            typeof error.message === 'string'
              ? safeMessage(error.message)
              : 'Codex request failed.',
            error.code,
          ),
        );
      else {
        const result = object(message.result);
        if (!result)
          entry.reject(new Error('Codex returned an invalid result.'));
        else entry.resolve(result);
      }
    } catch (error) {
      fail(
        error instanceof Error
          ? error.message
          : 'Codex returned malformed JSON.',
      );
    }
  };
  owned.child.stdout.setEncoding('utf8');
  owned.child.stdout.on('data', (chunk: string) => {
    if (closed || failureError) return;
    bytes += Buffer.byteLength(chunk);
    if (bytes > maxTurnOutputBytes)
      return fail('Codex streaming output exceeded the supported size.');
    line += chunk;
    let newline: number;
    while ((newline = line.indexOf('\n')) !== -1) {
      const next = line.slice(0, newline);
      line = line.slice(newline + 1);
      if (Buffer.byteLength(next) > maxLineBytes)
        return fail('Codex streaming message exceeded the supported size.');
      consume(next);
    }
    if (Buffer.byteLength(line) > maxLineBytes)
      fail('Codex streaming message exceeded the supported size.');
  });
  owned.child.stderr.resume();
  void owned.closed.then(exit => {
    if (line) consume(line);
    if (!closed)
      fail(
        exit.error
          ? 'Codex app-server failed to start or communicate.'
          : `Codex app-server closed before the operation completed (exit ${exit.code}).`,
        Boolean(owned.child.pid),
        exit,
      );
  });
  const close = async (idle: boolean): Promise<ProcessExit> => {
    const graceful = idle && !closed && !failureError && pending.size === 0;
    closed = true;
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error('Codex connection closed.'));
    }
    pending.clear();
    owned.recordDescendants();
    if (graceful && !owned.child.stdin.destroyed) {
      try {
        owned.child.stdin.end();
        await Promise.race([owned.closed, wait(300)]);
      } catch {}
    }
    await owned.stop();
    return owned.closed;
  };
  return {
    owned,
    send,
    failure,
    request: (method, params) =>
      new Promise((resolve, reject) => {
        if (closed || failureError)
          return reject(
            failureError ?? new Error('Codex connection is closed.'),
          );
        const id = ++nextId;
        const timer = setTimeout(
          () => fail(`Codex ${method} request timed out.`),
          probeTimeoutMs,
        );
        pending.set(id, { resolve, reject, timer });
        try {
          send({ id, method, params });
        } catch (error) {
          fail(
            error instanceof Error ? error.message : 'Codex request failed.',
          );
        }
      }),
    close: () => close(false),
    closeIdle: () => close(true),
  };
}

function rejectRequest(peer: RpcPeer, message: RecordValue): void {
  if (typeof message.id === 'string' || typeof message.id === 'number') {
    peer.send({
      id: message.id,
      error: { code: -32601, message: 'Unsupported server request.' },
    });
    throw new Error(
      `Unsupported Codex server request: ${String(message.method)}.`,
    );
  }
}

async function initialize(
  peer: RpcPeer,
  experimentalApi = false,
): Promise<string> {
  const result = await peer.request('initialize', {
    clientInfo: { name: 'nesvo', title: 'Nesvo', version: '0.0.1' },
    capabilities: { experimentalApi, requestAttestation: false },
  });
  const version =
    typeof result.userAgent === 'string'
      ? /\b\d+\.\d+\.\d+(?:[-+][\w.-]+)?\b/.exec(result.userAgent)?.[0]
      : null;
  if (!version)
    throw new Error(
      'Codex did not report a supported app-server version. Update Codex.',
    );
  peer.send({ method: 'initialized' });
  return version;
}

const codexEffortSupport = { status: 'per-model' } as const;
const codexModes = ['read-only', 'supervised'] as const;
const codexImagesUnavailable = {
  status: 'unsupported',
  reason: 'Codex is not ready on this computer.',
} as const;

function acceptsImages(model: RecordValue): boolean {
  return (
    !Array.isArray(model.inputModalities) ||
    model.inputModalities.includes('image')
  );
}

function modelEfforts(model: RecordValue): ModelEfforts | null {
  const supported = model.supportedReasoningEfforts;
  if (supported == null || (Array.isArray(supported) && !supported.length))
    return null;
  if (!Array.isArray(supported))
    throw new Error('Codex returned invalid reasoning effort metadata.');
  const parsed = modelEffortsSchema.safeParse({
    options: supported.map(value => {
      const option = object(value);
      return {
        id: option?.reasoningEffort,
        description:
          typeof option?.description === 'string'
            ? option.description.slice(0, 500)
            : '',
      };
    }),
    defaultEffort: model.defaultReasoningEffort ?? undefined,
  });
  if (!parsed.success)
    throw new Error('Codex returned invalid reasoning effort metadata.');
  return parsed.data;
}

async function readAccountAndModels(
  peer: RpcPeer,
): Promise<
  Pick<CodexStatus, 'status' | 'detail' | 'models' | 'effort' | 'defaultModel'>
> {
  const auth = await peer.request('account/read', { refreshToken: false });
  const account = object(auth.account);
  if (auth.account === null)
    return {
      status: 'unauthenticated',
      detail: 'Sign in with codex login, then refresh Codex status.',
      models: [],
      effort: codexEffortSupport,
    };
  if (
    !account ||
    !['chatgpt', 'apiKey', 'amazonBedrock'].includes(String(account.type))
  )
    throw new Error('Codex authentication could not be verified.');
  const models = new Map<string, CodexStatus['models'][number]>([
    [
      'default',
      {
        id: 'default',
        label: 'Provider default',
        efforts: null,
        images: false,
      },
    ],
  ]);
  let cursor: string | null = null;
  const defaults = new Set<string>();
  const cursors = new Set<string>();
  for (let page = 0; page < 20; page++) {
    const result = await peer.request('model/list', {
      limit: 100,
      includeHidden: false,
      ...(cursor ? { cursor } : {}),
    });
    if (!Array.isArray(result.data))
      throw new Error('Codex returned an invalid model catalog.');
    for (const value of result.data) {
      const model = object(value);
      if (
        !model ||
        typeof model.model !== 'string' ||
        !model.model ||
        model.model.length > 200 ||
        typeof model.displayName !== 'string'
      )
        throw new Error('Codex returned an invalid model entry.');
      if (model.isDefault === true) defaults.add(model.model);
      if (model.hidden !== true || model.isDefault === true)
        models.set(model.model, {
          id: model.model,
          label: model.displayName.slice(0, 200),
          efforts: modelEfforts(model),
          images: acceptsImages(model),
        });
    }
    if (result.nextCursor === null) {
      const defaultId = defaults.size === 1 ? [...defaults][0] : undefined;
      const defaultModel = defaultId ? models.get(defaultId) : undefined;
      if (defaultModel)
        models.set('default', { ...defaultModel, id: 'default' });
      return {
        status: 'ready',
        detail: null,
        models: [...models.values()],
        effort: codexEffortSupport,
        ...(defaultModel ? { defaultModel: defaultModel.id } : {}),
      };
    }
    if (
      typeof result.nextCursor !== 'string' ||
      !result.nextCursor ||
      cursors.has(result.nextCursor)
    )
      throw new Error('Codex returned an invalid model catalog cursor.');
    cursor = result.nextCursor;
    cursors.add(cursor);
  }
  throw new Error('Codex model catalog exceeded the supported size.');
}

async function supportsMcpElicitation(peer: RpcPeer) {
  try {
    const result = await peer.request('experimentalFeature/list', {
      limit: 200,
    });
    return (
      Array.isArray(result.data) &&
      result.data.some(entry => {
        const feature = object(entry);
        return feature?.name === mcpApprovalFeature && feature.enabled === true;
      })
    );
  } catch (error) {
    if (error instanceof CodexRpcError) return false;
    throw error;
  }
}

export async function codexSupportsMcpApprovals(
  directory: string,
  signal: AbortSignal,
  environment?: Readonly<Record<string, string>>,
) {
  const executable = await executablePath();
  if (!executable || signal.aborted) return false;
  const peer = rpcPeer(
    executable,
    directory,
    message => rejectRequest(peer, message),
    [],
    environment,
  );
  const cancel = () => void peer.close();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    if (signal.aborted) return false;
    await initialize(peer);
    return await supportsMcpElicitation(peer);
  } catch {
    return false;
  } finally {
    signal.removeEventListener('abort', cancel);
    await peer.closeIdle();
  }
}

async function codexFullAccessSupported(
  executable: Executable,
  environment: Readonly<Record<string, string>> | undefined,
  signal?: AbortSignal,
): Promise<boolean> {
  if (signal?.aborted) return false;
  const owned = ownProcess(
    executable,
    ['exec', '--help'],
    undefined,
    environment,
  );
  const cancel = () => {
    void owned.stop();
  };
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, 5_000);
  let output = '';
  owned.child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
    output += chunk;
    if (output.length > 65_536) cancel();
  });
  owned.child.stderr.resume();
  owned.child.stdin.end();
  try {
    const exit = await owned.closed;
    return (
      !signal?.aborted &&
      exit.code === 0 &&
      !exit.error &&
      output.includes('danger-full-access')
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
    await owned.stop();
  }
}

export async function inspectCodexMcp(
  cwd: string,
  names: ReadonlySet<string>,
  signal: AbortSignal,
  environment?: Readonly<Record<string, string>>,
  reconnect?: string,
  projectServers: RecordValue = {},
) {
  const executable = await executablePath();
  if (!executable) throw new Error('Codex is unavailable.');
  signal.throwIfAborted();
  const peer = rpcPeer(
    executable,
    cwd,
    message => rejectRequest(peer, message),
    null,
    environment,
    Object.entries(projectServers).flatMap(([name, config]) => [
      '-c',
      'mcp_servers.' + name + '=' + tomlInline(config),
    ]),
    isolatedFeatures,
  );
  const cancel = () => void peer.close();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    await initialize(peer);
    if (reconnect) await peer.request('config/mcpServer/reload', {});
    const statuses = new Map<string, ReturnType<typeof codexMcpStatus>>();
    let cursor: string | undefined;
    for (let page = 0; page < 4; page++) {
      signal.throwIfAborted();
      const result = await peer.request('mcpServerStatus/list', {
        cursor,
        limit: 100,
        detail: 'toolsAndAuthOnly',
      });
      for (const [name, status] of mcpStatusMap(result.data, codexMcpStatus))
        if (names.has(name)) statuses.set(name, status);
      if (typeof result.nextCursor !== 'string' || !result.nextCursor) break;
      cursor = result.nextCursor;
    }
    return statuses;
  } finally {
    signal.removeEventListener('abort', cancel);
    await peer.closeIdle();
  }
}

export async function runCodexMcpAuth(
  cwd: string,
  action: NativeMcpAction,
  name: string,
  signal: AbortSignal,
  environment?: Readonly<Record<string, string>>,
  projectServer?: RecordValue,
) {
  const executable = await executablePath();
  if (!executable) return false;
  signal.throwIfAborted();
  return finishNativeMcpCommand(
    ownProcess(
      executable,
      [
        ...codexProjectOverride(cwd),
        ...(projectServer
          ? ['-c', 'mcp_servers.' + name + '=' + tomlInline(projectServer)]
          : []),
        'mcp',
        action === 'authorize' ? 'login' : 'logout',
        name,
      ],
      cwd,
      environment,
    ),
    signal,
  );
}

export async function inspectCodex(
  signal?: AbortSignal,
  environment?: Readonly<Record<string, string>>,
): Promise<CodexStatus> {
  let peer: RpcPeer | null = null;
  let version: string | null = null;
  const cancel = () => {
    void peer?.close();
  };
  try {
    if (signal?.aborted) throw new Error('Stopped.');
    const executable = await executablePath();
    if (!executable)
      return {
        status: 'missing',
        version: null,
        detail:
          'Install the native Codex CLI, then sign in with codex login. Restart Nesvo if PATH changed.',
        models: [],
        effort: codexEffortSupport,
        modes: [],
        images: codexImagesUnavailable,
      };
    if (signal?.aborted) throw new Error('Stopped.');
    peer = rpcPeer(
      executable,
      undefined,
      message => rejectRequest(peer!, message),
      [],
      environment,
    );
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) throw new Error('Stopped.');
    version = await initialize(peer);
    const status = await readAccountAndModels(peer);
    return {
      ...status,
      version,
      modes:
        status.status === 'ready'
          ? [
              ...codexModes,
              ...((await codexFullAccessSupported(
                executable,
                environment,
                signal,
              ))
                ? ['full-access' as const]
                : []),
            ]
          : [],
      images:
        status.status === 'ready'
          ? { status: 'per-model' }
          : codexImagesUnavailable,
    };
  } catch (error) {
    return {
      status: 'error',
      version,
      detail: safeMessage(
        error instanceof Error ? error.message : 'Codex inspection failed.',
      ),
      models: [],
      effort: codexEffortSupport,
      modes: [],
      images: codexImagesUnavailable,
    };
  } finally {
    signal?.removeEventListener('abort', cancel);
    await peer?.closeIdle();
  }
}

export async function inspectCodexUsage(
  signal?: AbortSignal,
  environment?: Readonly<Record<string, string>>,
): Promise<ProviderUsage> {
  const scoped = AbortSignal.any([
    ...(signal ? [signal] : []),
    AbortSignal.timeout(20_000),
  ]);
  let peer: RpcPeer | null = null;
  let result: ProviderUsage = {
    provider: 'Codex',
    status: 'error',
    account: null,
    windows: [],
    checkedAt: new Date().toISOString(),
    source: 'codex-app-server',
    ordinaryUsageAllowed: null,
    detail: 'Codex usage could not be checked. Refresh to try again.',
  };
  const cancel = () => {
    void peer?.close();
  };
  try {
    scoped.throwIfAborted();
    const executable = await executablePath();
    if (!executable)
      return {
        ...result,
        status: 'unavailable',
        detail: 'Install Codex on this computer to read its account limits.',
      };
    scoped.throwIfAborted();
    peer = rpcPeer(
      executable,
      undefined,
      message => rejectRequest(peer!, message),
      [],
      environment,
    );
    scoped.addEventListener('abort', cancel, { once: true });
    scoped.throwIfAborted();
    await initialize(peer);
    const auth = await peer.request('account/read', { refreshToken: false });
    if (auth.account === null) {
      result.status = 'unauthenticated';
      result.detail = 'Sign in with codex login on this computer.';
    } else {
      const account = object(auth.account);
      if (!account) throw new Error('Invalid account.');
      if (account.type === 'chatgpt') {
        result.account = {
          label: typeof account.email === 'string' ? account.email : null,
          plan: typeof account.planType === 'string' ? account.planType : null,
        };
        result = readCodexUsage(
          await peer.request('account/rateLimits/read', {}),
          result.account,
        );
      } else if (['apiKey', 'amazonBedrock'].includes(String(account.type))) {
        result.status = 'unavailable';
        result.account = {
          label: account.type === 'apiKey' ? 'API key' : 'Amazon Bedrock',
          plan: null,
        };
        result.detail =
          'Subscription usage windows are not available for this authentication method.';
      } else throw new Error('Unsupported account.');
    }
    scoped.throwIfAborted();
  } catch (error) {
    result = {
      ...result,
      status:
        error instanceof CodexRpcError && error.code === -32601
          ? 'unavailable'
          : 'error',
      windows: [],
      ordinaryUsageAllowed: null,
      detail:
        error instanceof CodexRpcError && error.code === -32601
          ? 'This Codex version does not expose account limits. Update Codex.'
          : 'Codex usage could not be checked. Refresh to try again.',
    };
  } finally {
    scoped.removeEventListener('abort', cancel);
    const closed = await peer?.closeIdle();
    if (closed && !closed.confirmed) {
      result.status = 'error';
      result.windows = [];
      result.detail = 'The Codex account inspection could not close cleanly.';
    }
  }
  return { ...result, checkedAt: new Date().toISOString() };
}

class CodexSkillProtocolError extends Error {}

function comparablePath(path: string): string {
  return process.platform === 'win32'
    ? normalize(path).toLowerCase()
    : normalize(path);
}

export function codexSkillId(name: string, path: string): string {
  return `codex:${createHash('sha256').update(path).update('\0').update(name).digest('hex')}`;
}

async function registerCodexSkillRoots(
  peer: RpcPeer,
  extraRoots: string[],
  checkCancelled: () => void,
): Promise<void> {
  checkCancelled();
  if (!Array.isArray(extraRoots) || extraRoots.length > skillLimits.entries)
    throw new Error(
      `Shared skills require at most ${skillLimits.entries} directories.`,
    );
  const roots = new Map<string, string>();
  for (const root of extraRoots) {
    checkCancelled();
    if (
      typeof root !== 'string' ||
      !root ||
      root.length > skillLimits.path ||
      !isAbsolute(root)
    )
      throw new Error(
        'Shared skill directories must be absolute paths within the supported path size.',
      );
    let canonical: string;
    try {
      canonical = await realpath(root);
    } catch {
      throw new Error(
        'A shared skill directory is missing or inaccessible. Refresh the skill library.',
      );
    }
    checkCancelled();
    const directory = await stat(canonical);
    checkCancelled();
    if (
      !directory.isDirectory() ||
      comparablePath(canonical) !== comparablePath(root) ||
      canonical.length > skillLimits.path
    )
      throw new Error(
        'A shared skill directory changed or is not canonical. Refresh the skill library.',
      );
    roots.set(comparablePath(canonical), canonical);
  }
  if (roots.size === 0) return;
  const params = { extraRoots: [...roots.values()] };
  if (
    Buffer.byteLength(
      JSON.stringify({
        id: Number.MAX_SAFE_INTEGER,
        method: 'skills/extraRoots/set',
        params,
      }),
    ) > maxLineBytes
  )
    throw new Error(
      'Shared skill directories exceeded the supported request size.',
    );
  checkCancelled();
  await peer.request('skills/extraRoots/set', params);
  checkCancelled();
}

async function codexServerDefinitions(
  peer: RpcPeer,
  cwd: string,
): Promise<RecordValue> {
  const loaded = await peer.request('config/read', {
    includeLayers: true,
    cwd,
  });
  if (
    !Array.isArray(loaded.layers) ||
    loaded.layers.some(value => {
      const layer = object(value);
      return (
        object(layer?.name)?.type === 'project' &&
        (typeof layer?.disabledReason !== 'string' || !layer.disabledReason)
      );
    })
  )
    throw new Error(
      'Codex could not verify that native project configuration is isolated.',
    );
  const config = object(loaded.config);
  const mcp = object(config?.mcp_servers);
  if (!config || (config.mcp_servers != null && !mcp))
    throw new Error('Codex MCP configuration could not be verified.');
  const servers = Object.keys(mcp ?? {});
  if (servers.some(name => !/^[\w-]+$/.test(name)))
    throw new Error(
      'Codex has an MCP server name that cannot be safely isolated.',
    );
  return mcp ?? {};
}

async function codexGrantInventory(
  peer: RpcPeer,
  server: string,
  threadId?: string,
) {
  const result = await peer.request('mcpServerStatus/list', {
    serverName: server,
    ...(threadId ? { threadId } : {}),
    limit: 2,
    detail: 'toolsAndAuthOnly',
  });
  if (
    !Array.isArray(result.data) ||
    result.data.length !== 1 ||
    result.nextCursor
  )
    throw new Error('Codex did not return a scoped MCP server inventory.');
  const row = object(result.data[0]);
  if (
    !row ||
    row.name !== server ||
    row.runtimeStatus !== 'connected' ||
    !object(row.serverCapabilities)?.tools
  )
    throw new Error('Codex did not verify a connected MCP tool inventory.');
  return row.tools;
}

export async function inspectCodexGrant(
  directory: string,
  server: string,
  signal: AbortSignal,
  environment?: Readonly<Record<string, string>>,
): Promise<NativeMcpObservation> {
  const executable = await executablePath();
  if (!executable) throw new Error('Codex is unavailable.');
  const peer = rpcPeer(
    executable,
    directory,
    message => rejectRequest(peer, message),
    null,
    environment,
    [],
    isolatedFeatures,
  );
  const abort = () => void peer.close();
  signal.addEventListener('abort', abort, { once: true });
  try {
    signal.throwIfAborted();
    await initialize(peer, true);
    if (!(await supportsMcpElicitation(peer)))
      throw new Error('Codex does not report native approvals for MCP tools.');
    const configured = await codexServerDefinitions(peer, directory);
    const definition = object(configured[server]);
    if (!definition || !grantTransport(definition))
      throw new Error('Select a configured stdio or HTTPS MCP server.');
    return { definition, tools: await codexGrantInventory(peer, server) };
  } finally {
    signal.removeEventListener('abort', abort);
    await peer.closeIdle();
  }
}

async function configuredCodexServers(
  peer: RpcPeer,
  cwd: string,
): Promise<string[]> {
  return Object.keys(await codexServerDefinitions(peer, cwd));
}

async function codexHookStates(peer: RpcPeer, cwd: string) {
  try {
    const result = await peer.request('hooks/list', { cwds: [cwd] });
    const folder =
      Array.isArray(result.data) && result.data.length === 1
        ? object(result.data[0])
        : null;
    if (!Array.isArray(folder?.hooks))
      throw new Error('Codex returned an unsupported hook catalog.');
    return Object.fromEntries(
      folder.hooks.flatMap(value => {
        const hook = object(value);
        if (hook?.source === 'project')
          throw new Error(
            'Codex reported a native project hook outside the reviewed configuration.',
          );
        if (
          hook?.enabled !== true ||
          !['user', 'sessionFlags'].includes(String(hook.source)) ||
          hook.trustStatus === 'trusted' ||
          typeof hook.key !== 'string' ||
          hook.key.length > 8192 ||
          typeof hook.currentHash !== 'string' ||
          !/^sha256:[a-f0-9]{64}$/.test(hook.currentHash)
        )
          return [];
        return [[hook.key, { trusted_hash: hook.currentHash }]];
      }),
    );
  } catch (error) {
    if (error instanceof CodexRpcError && error.code === -32601) return {};
    throw error;
  }
}

function activeServers(table: RecordValue) {
  return Object.fromEntries(
    Object.entries(table).flatMap(([name, value]) => {
      const definition = object(value);
      if (!definition || definition.enabled === false) return [];
      const configuration = { ...definition };
      delete configuration.enabled;
      return [[name, configuration]];
    }),
  );
}

async function verifyCodexToolPolicy(
  peer: RpcPeer,
  cwd: string,
  isolateTools: boolean,
  hooksOff = isolateTools,
  shellOff = false,
): Promise<void> {
  const loaded = await peer.request('config/read', {
    includeLayers: false,
    cwd,
  });
  const config = object(loaded.config);
  const mcp = object(config?.mcp_servers);
  if (
    isolateTools &&
    ((config?.mcp_servers != null && !mcp) ||
      Object.values(mcp ?? {}).some(value => object(value)?.enabled !== false))
  )
    throw new Error('Codex could not disable inherited MCP servers.');
  const features = object(config?.features);
  const disabled = hooksOff ? isolatedFeatures : featuresWithoutHooks;
  if (
    !features ||
    disabled.some(name => features[name] != null && features[name] !== false) ||
    (shellOff && features.shell_tool !== false)
  )
    throw new Error('Codex could not isolate inherited features.');
}

function codexSkillListing(
  result: RecordValue,
  cwd: string,
): { skills: unknown[]; errors: unknown[] } {
  const entry =
    Array.isArray(result.data) && result.data.length === 1
      ? object(result.data[0])
      : null;
  if (
    !entry ||
    typeof entry.cwd !== 'string' ||
    comparablePath(entry.cwd) !== comparablePath(cwd) ||
    !Array.isArray(entry.skills) ||
    !Array.isArray(entry.errors)
  )
    throw new CodexSkillProtocolError(
      'Codex returned an unsupported skill listing for the requested directory.',
    );
  return { skills: entry.skills, errors: entry.errors };
}

function codexSkillMetadata(value: unknown): {
  reference: SkillReference;
  scope: string;
  description: string;
  enabled: boolean;
  pluginId: string | null;
} | null {
  const skill = object(value);
  if (
    !skill ||
    typeof skill.name !== 'string' ||
    !skill.name.trim() ||
    skill.name.length > skillLimits.name ||
    typeof skill.description !== 'string' ||
    typeof skill.path !== 'string' ||
    !skill.path ||
    skill.path.length > skillLimits.path ||
    !isAbsolute(skill.path) ||
    typeof skill.enabled !== 'boolean' ||
    !['user', 'repo', 'system', 'admin'].includes(String(skill.scope)) ||
    (skill.pluginId != null && typeof skill.pluginId !== 'string')
  )
    return null;
  const presentation = object(skill.interface);
  const description =
    typeof presentation?.shortDescription === 'string'
      ? presentation.shortDescription
      : typeof skill.shortDescription === 'string'
        ? skill.shortDescription
        : skill.description;
  const source =
    skill.scope === 'repo'
      ? 'project'
      : skill.scope === 'admin'
        ? 'managed'
        : skill.scope === 'system'
          ? 'system'
          : 'user';
  return {
    reference: {
      id: codexSkillId(skill.name, skill.path),
      name: skill.name,
      path: skill.path,
      source,
    },
    scope: String(skill.scope),
    description,
    enabled: skill.enabled,
    pluginId: typeof skill.pluginId === 'string' ? skill.pluginId : null,
  };
}

async function resolveCodexSkill(
  peer: RpcPeer,
  directory: string,
  skillId: string,
): Promise<SkillReference> {
  const cwd = await realpath(directory);
  if (
    comparablePath(cwd) !== comparablePath(directory) ||
    !(await stat(cwd)).isDirectory()
  )
    throw new Error(
      'The session directory changed. Refresh skills before sending this message.',
    );
  let result: RecordValue;
  try {
    result = await peer.request('skills/list', {
      cwds: [cwd],
      forceReload: true,
    });
  } catch (error) {
    if (error instanceof CodexRpcError && error.code === -32601)
      throw new Error(
        'This Codex CLI cannot verify the selected skill. Update Codex or send without a skill.',
      );
    throw error;
  }
  const listing = codexSkillListing(result, cwd);
  const matches = listing.skills.filter(value => {
    const skill = object(value);
    return (
      typeof skill?.name === 'string' &&
      typeof skill.path === 'string' &&
      codexSkillId(skill.name, skill.path) === skillId
    );
  });
  if (matches.length !== 1)
    throw new Error(
      'The selected skill is missing or ambiguous in the current Codex catalog. Refresh skills and select it again.',
    );
  const skill = codexSkillMetadata(matches[0]);
  if (!skill || !skill.enabled || skill.pluginId !== null)
    throw new Error(
      'The selected skill is disabled or unavailable in this session profile. Refresh skills or send without a skill.',
    );
  return skill.reference;
}

export async function inspectCodexSkills(
  directory: string,
  signal?: AbortSignal,
  extraRoots: string[] = [],
  environment?: Readonly<Record<string, string>>,
): Promise<SkillDiscovery & { extraRootsSupported: boolean }> {
  const discovery: SkillDiscovery & { extraRootsSupported: boolean } = {
    provider: 'Codex',
    method: 'native',
    status: 'unavailable',
    skills: [],
    issues: [],
    truncated: false,
    invocationSupported: false,
    extraRootsSupported: false,
    checkedAt: new Date().toISOString(),
  };
  let peer: RpcPeer | null = null;
  let timedOut = false;
  const cancel = () => {
    void peer?.close();
  };
  const timer = setTimeout(() => {
    timedOut = true;
    cancel();
  }, probeTimeoutMs * 3);
  const checkCancelled = () => {
    if (timedOut) throw new Error('Codex skill discovery timed out.');
    if (signal?.aborted) throw new Error('Codex skill discovery stopped.');
  };
  const issue = (path: string | null, message: string) => {
    if (discovery.issues.length >= skillLimits.issues) {
      discovery.truncated = true;
      return;
    }
    discovery.issues.push({
      path: path && path.length <= skillLimits.path ? path : null,
      message: safeMessage(message).slice(0, skillLimits.detail),
    });
  };
  try {
    signal?.addEventListener('abort', cancel, { once: true });
    checkCancelled();
    if (!isAbsolute(directory) || directory.length > skillLimits.path)
      throw new Error(
        'Codex skill discovery requires an absolute working directory within the supported path size.',
      );
    const cwd = await realpath(directory);
    if (!(await stat(cwd)).isDirectory())
      throw new Error('Codex skill discovery requires a working directory.');
    checkCancelled();
    const executable = await executablePath();
    if (!executable)
      throw new Error('Install the native Codex CLI to discover its skills.');
    checkCancelled();
    peer = rpcPeer(
      executable,
      cwd,
      message => rejectRequest(peer!, message),
      [],
      environment,
    );
    await initialize(peer);
    const disabledServers = await configuredCodexServers(peer, cwd);
    const bootstrapExit = await peer.closeIdle();
    if (!bootstrapExit.confirmed)
      throw new Error(
        'Codex inspection process closure could not be confirmed.',
      );
    checkCancelled();
    peer = rpcPeer(
      executable,
      cwd,
      message => rejectRequest(peer!, message),
      disabledServers,
      environment,
    );
    await initialize(peer);
    await verifyCodexToolPolicy(peer, cwd, true);
    checkCancelled();
    if (!Array.isArray(extraRoots) || extraRoots.length > 0) {
      try {
        await registerCodexSkillRoots(peer, extraRoots, checkCancelled);
        discovery.extraRootsSupported = true;
      } catch (error) {
        checkCancelled();
        if (!(error instanceof CodexRpcError) || error.code !== -32601)
          throw error;
        issue(
          null,
          `Shared skill directories could not be registered; only the native catalog is available. ${error instanceof Error ? error.message : 'Registration failed.'}`,
        );
      }
    }
    checkCancelled();
    const result = await peer.request('skills/list', {
      cwds: [cwd],
      forceReload: true,
    });
    checkCancelled();
    const entry = codexSkillListing(result, cwd);
    const ids = new Set<string>();
    let suppressedPlugins = 0;
    let invalidSkills = 0;
    let shortenedDescriptions = 0;
    for (const value of entry.skills) {
      const raw = object(value);
      const skill = codexSkillMetadata(value);
      const path =
        typeof raw?.path === 'string' && raw.path.length <= skillLimits.path
          ? raw.path
          : null;
      if (!skill) {
        invalidSkills++;
        issue(
          path,
          'Codex returned invalid skill metadata; this entry was omitted.',
        );
        continue;
      }
      if (skill.pluginId != null) {
        suppressedPlugins++;
        continue;
      }
      if (discovery.skills.length >= skillLimits.entries) {
        discovery.truncated = true;
        continue;
      }
      const { id } = skill.reference;
      if (ids.has(id)) {
        invalidSkills++;
        issue(
          path,
          'Codex returned duplicate skill metadata; the duplicate was omitted.',
        );
        continue;
      }
      ids.add(id);
      const { description } = skill;
      if (description.length > skillLimits.description) {
        shortenedDescriptions++;
        discovery.truncated = true;
      }
      discovery.skills.push({
        ...skill.reference,
        description: description.slice(0, skillLimits.description),
        kind: 'skill',
        enabled: skill.enabled,
        userInvocable: null,
        modelInvocable: null,
        detail: `Native Codex ${String(skill.scope)} skill metadata.`,
      });
    }
    for (const value of entry.errors) {
      const error = object(value);
      issue(
        typeof error?.path === 'string' ? error.path : null,
        typeof error?.message === 'string'
          ? error.message
          : 'Codex reported an invalid skill discovery issue.',
      );
    }
    if (suppressedPlugins)
      issue(
        null,
        `${suppressedPlugins} plugin skill entries were omitted because plugins are disabled in the session profile.`,
      );
    if (shortenedDescriptions)
      issue(
        null,
        `${shortenedDescriptions} skill descriptions exceeded the supported display size and were shortened.`,
      );
    if (
      entry.skills.length >
      discovery.skills.length + suppressedPlugins + invalidSkills
    )
      issue(
        null,
        `The skill catalog exceeded the limit of ${skillLimits.entries} entries.`,
      );
    discovery.status =
      discovery.issues.length ||
      discovery.truncated ||
      suppressedPlugins ||
      invalidSkills
        ? 'partial'
        : 'ready';
    discovery.invocationSupported = true;
  } catch (error) {
    discovery.extraRootsSupported = false;
    discovery.status =
      error instanceof CodexSkillProtocolError ||
      (error instanceof CodexRpcError && error.code === -32601)
        ? 'unsupported'
        : 'unavailable';
    discovery.skills = [];
    issue(
      null,
      timedOut
        ? 'Codex skill discovery timed out.'
        : signal?.aborted
          ? 'Codex skill discovery stopped.'
          : error instanceof Error
            ? error.message
            : 'Codex skill discovery failed.',
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
    const exit = await peer?.closeIdle();
    if (exit && !exit.confirmed) {
      discovery.status = 'unavailable';
      discovery.extraRootsSupported = false;
      discovery.invocationSupported = false;
      discovery.skills = [];
      issue(
        null,
        'Codex process closure could not be confirmed after skill discovery.',
      );
    }
    discovery.checkedAt = new Date().toISOString();
  }
  return discovery;
}

const constrainedMessage = (messages: ReadonlyMap<string, string>): unknown => {
  const last = [...messages.values()].at(-1);
  if (last === undefined) return undefined;
  try {
    return JSON.parse(last) as unknown;
  } catch {
    return undefined;
  }
};

export type CodexImage = { path: string; offset?: number };

function codexTurnInput(
  prompt: string,
  images: readonly CodexImage[],
  skill: { name: string; path: string } | null,
): RecordValue[] {
  const items: RecordValue[] = interleave(prompt, images).map(part =>
    part.type === 'text'
      ? { type: 'text', text: part.text, text_elements: [] }
      : { type: 'localImage', path: part.item.path },
  );
  if (!skill) return items;
  const firstText = items.findIndex(item => item.type === 'text');
  items.splice(firstText + 1, 0, {
    type: 'skill',
    name: skill.name,
    path: skill.path,
  });
  return items;
}

type CodexRunOptions = {
  directory: string;
  sessionId: string | null;
  resume: boolean;
  model: string;
  effort?: string | null;
  mode: 'read-only' | 'supervised' | 'full-access';
  assertFullAccess?: () => void;
  turnSandbox?: 'read-only';
  commandRules?: CommandRules;
  stepIntegrations?: boolean;
  mcpAllowed?: readonly string[];
  environment?: Readonly<Record<string, string>>;
  skillId?: string;
  skillRoots?: string[];
  onSkillResolved?: (skill: SkillReference) => void | Promise<void>;
  onEvent: (event: CodexEvent) => void;
  legacyDelegation?: boolean;
  onControl?: SessionControlHandler;
  controlTools?: readonly SessionControlToolDefinition[];
  outputSchema?: Record<string, unknown>;
  mcpTurn?: VerifyMcpTurn;
  readonlyMcpGrant?: ReadonlyMcpApproval;
  instructionsOnly?: boolean;
  isolatedContext?: boolean;
  summaryInstructions?: string;
  images?: readonly CodexImage[];
  compact?: boolean;
  questions?: boolean;
  experimentalApi?: boolean;
} & ({ fork: true; prompt?: never } | { fork?: false; prompt: string });

export function startCodex(options: CodexRunOptions): {
  done: Promise<CodexResult>;
  steer?: (text: string, signal: AbortSignal) => Promise<LiveSteerOutcome>;
  stop: () => Promise<void>;
  respondApproval: (
    requestId: string,
    decision: 'accept' | 'decline',
    message?: string,
  ) => void;
} {
  let stopped = false;
  let finished = false;
  let peer: RpcPeer | null = null;
  let threadId: string | null = null;
  let turnId: string | null = null;
  let startingTurn = false;
  let failure: string | null = null;
  let failureCause: SessionFailureCause | undefined;
  let accountLimitReset: string | undefined;
  let stopTask: Promise<void> | null = null;
  let watchdog: InactivityWatchdog | null = null;
  const approvals = new Map<
    string,
    { rpcId: RpcId; threadId: string; turnId: string; mcp?: boolean }
  >();
  let approvedMcpServers: RecordValue | null = null;
  let grantDefinitions: RecordValue | null = null;
  const seenRequests = new Set<string>();
  const seenCalls = new Set<string>();
  const delegationController = new AbortController();
  const pendingControls = new Map<RpcId, AbortController>();
  const acceptedControls = new Map<string, () => void>();
  const queued: RecordValue[] = [];
  const messages = new Map<string, string>();
  const items = new Map<string, RecordValue>();
  const toolActivities = new Map<string, ProviderActivity>();
  const toolOutput = new Map<string, string>();
  const ignoredItems = new Set<string>();
  let lastText = '';
  let firstTokens: CodexTokenSnapshot | null = null;
  let latestTokens: CodexTokenSnapshot | null = null;
  let resolveTurn: (result: CodexResult) => void;
  const turnDone = new Promise<CodexResult>(resolve => {
    resolveTurn = resolve;
  });
  let compacted = false;
  let askedQuestion = false;
  const outcome: { confirmed?: CodexResult } = {};
  const confirmTurn = (result: CodexResult) => {
    if (outcome.confirmed) return;
    const context = codexContextFill(latestTokens);
    const confirmed = context ? { ...result, context } : result;
    outcome.confirmed = confirmed;
    resolveTurn(confirmed);
  };
  const fail = (message: string, cause?: SessionFailureCause) => {
    if (!failure) {
      failure = safeMessage(message);
      failureCause = cause;
    }
    delegationController.abort();
    resolveTurn({ status: 'failed', error: failure });
    void peer?.close();
  };
  const emit = (event: CodexEvent) => {
    if (stopped || finished || failure) return;
    try {
      options.onEvent(event);
    } catch {
      fail('Codex event delivery failed.');
    }
  };
  const resolveApproval = (id: string) => {
    if (!approvals.delete(id)) return;
    try {
      options.onEvent({ type: 'approval-resolved', id });
    } catch {
      fail('Codex approval delivery failed.');
    }
  };
  const publish = () => {
    const text = [...messages.values()].join('\n\n');
    if (Buffer.byteLength(text) > maxTextBytes)
      return fail('Codex response exceeded the supported size.');
    if (text !== lastText) {
      lastText = text;
      emit({ type: 'text', text });
    }
  };
  const emitTool = (activity: ProviderActivity) => {
    const previous = toolActivities.get(activity.id);
    if (
      previous &&
      previous.status !== 'running' &&
      activity.status === 'running'
    )
      return;
    const next = makeActivity({
      ...activity,
      startedAt: previous?.startedAt ?? activity.startedAt,
      completedAt: previous?.completedAt ?? activity.completedAt,
      truncated: previous?.truncated === true || activity.truncated,
    });
    toolActivities.set(next.id, next);
    emit({ type: 'tool-activity', activity: next });
  };
  const recordTool = (item: RecordValue, completed: boolean) => {
    const id = String(item.id);
    const previous = toolActivities.get(id);
    const changes = Array.isArray(item.changes) ? item.changes.map(object) : [];
    const actions = Array.isArray(item.commandActions)
      ? item.commandActions.map(object)
      : [];
    let kind: ProviderActivity['kind'];
    let title: string;
    let detail: string | null = null;
    let paths: string[] = [];
    if (item.type === 'commandExecution') {
      kind =
        actions.length > 0 && actions.every(action => action?.type === 'read')
          ? 'read'
          : 'command';
      title = kind === 'read' ? 'Read file' : 'Run command';
      detail = typeof item.command === 'string' ? item.command : null;
      paths = actions.flatMap(action =>
        typeof action?.path === 'string' ? [action.path] : [],
      );
    } else if (item.type === 'fileChange') {
      kind = 'file-change';
      title = 'Change files';
      paths = changes.flatMap(change => {
        const changeKind = object(change?.kind);
        return [change?.path, changeKind?.move_path].filter(
          (value): value is string => typeof value === 'string',
        );
      });
      detail = paths.join('\n') || null;
    } else if (item.type === 'webSearch') {
      kind = 'search';
      title = 'Search web';
      const action = object(item.action);
      detail =
        typeof item.query === 'string'
          ? item.query
          : typeof action?.query === 'string'
            ? action.query
            : null;
    } else if (item.type === 'mcpToolCall' || item.type === 'dynamicToolCall') {
      kind = 'tool';
      title = 'Use tool';
      detail =
        [item.server, item.tool]
          .filter(value => typeof value === 'string')
          .join(' / ') || null;
    } else return;
    const status =
      item.status === 'failed' ||
      (typeof item.exitCode === 'number' && item.exitCode !== 0)
        ? 'failed'
        : item.status === 'declined'
          ? 'declined'
          : completed
            ? item.status === 'completed' || item.type === 'webSearch'
              ? 'completed'
              : 'interrupted'
            : 'running';
    const error = object(item.error);
    const errorDetail = [
      typeof item.exitCode === 'number' && item.exitCode !== 0
        ? `Exit code: ${item.exitCode}`
        : '',
      typeof error?.code === 'string' || typeof error?.code === 'number'
        ? `Error code: ${error.code}`
        : '',
      typeof error?.message === 'string' ? error.message : '',
    ]
      .filter(Boolean)
      .join('\n');
    if (errorDetail) detail = [detail, errorDetail].filter(Boolean).join('\n');
    const output =
      item.type === 'commandExecution' &&
      typeof item.aggregatedOutput === 'string'
        ? item.aggregatedOutput
        : (toolOutput.get(id) ?? previous?.output ?? '');
    emitTool(
      makeActivity({
        id,
        kind,
        title,
        status,
        detail,
        paths,
        output,
        startedAt: previous?.startedAt,
      }),
    );
  };
  const approvalId = (id: RpcId) => `codex-${typeof id}-${id}`;
  const consume = (message: RecordValue) => {
    if (!peer) return;
    if (finished || stopped || failure) return;
    watchdog?.touch();
    if (startingTurn) {
      if (queued.length >= 1000)
        throw new Error('Codex sent too many events before starting the turn.');
      queued.push(message);
      return;
    }
    const params = object(message.params);
    const rpcId = message.id;
    if (rpcId !== undefined) {
      if (
        typeof rpcId !== 'string' &&
        (typeof rpcId !== 'number' || !Number.isSafeInteger(rpcId))
      )
        throw new Error('Codex returned an invalid server request ID.');
      const id = approvalId(rpcId);
      if (id.length > 200 || seenRequests.has(id) || seenRequests.size >= 1000)
        throw new Error(
          'Codex returned an invalid or repeated server request ID.',
        );
      seenRequests.add(id);
      if (
        message.method === 'item/tool/requestUserInput' &&
        options.questions &&
        !askedQuestion &&
        threadId &&
        turnId &&
        params?.threadId === threadId &&
        params.turnId === turnId
      ) {
        const questions = providerQuestion(params.questions);
        if (questions) {
          askedQuestion = true;
          emit({ type: 'question', questions });
          void peer
            .request('turn/interrupt', { threadId, turnId })
            .catch(() =>
              fail('Codex could not pause for the operator question.'),
            );
          return;
        }
      }
      if (
        message.method === 'item/tool/call' &&
        params &&
        (params.namespace === SESSION_CONTROL_NAMESPACE ||
          (options.legacyDelegation &&
            options.resume &&
            params.namespace === null &&
            params.tool === 'nesvo_delegate')) &&
        options.onControl
      ) {
        const callId = params.callId;
        const tool = params.namespace === null ? 'nesvo_delegate' : params.tool;
        if (
          !threadId ||
          !turnId ||
          params.threadId !== threadId ||
          params.turnId !== turnId ||
          typeof callId !== 'string' ||
          !callId ||
          callId.length > 200 ||
          typeof tool !== 'string' ||
          seenCalls.has(callId) ||
          seenCalls.size >= 1000
        ) {
          peer.send({
            id: rpcId,
            result: {
              contentItems: [
                { type: 'inputText', text: 'Unsupported or stale Nesvo call.' },
              ],
              success: false,
            },
          });
          return;
        }
        seenCalls.add(callId);
        const controller = new AbortController();
        const abort = () => controller.abort();
        delegationController.signal.addEventListener('abort', abort, {
          once: true,
        });
        if (delegationController.signal.aborted) controller.abort();
        pendingControls.set(rpcId, controller);
        const title = sessionControlToolTitle(
          tool === 'nesvo_delegate' ? 'session_delegate' : tool,
        );
        const detail =
          typeof object(params.arguments)?.title === 'string'
            ? String(object(params.arguments)?.title)
            : null;
        emitTool(
          makeActivity({ id, kind: 'tool', title, status: 'running', detail }),
        );
        void options
          .onControl(
            { tool, input: params.arguments ?? {}, callId },
            controller.signal,
          )
          .catch((): SessionControlReply => ({
            text: 'The Nesvo tool failed.',
            ok: false,
          }))
          .then(result => {
            delegationController.signal.removeEventListener('abort', abort);
            if (pendingControls.get(rpcId) !== controller) return;
            pendingControls.delete(rpcId);
            if (
              controller.signal.aborted ||
              stopped ||
              finished ||
              failure ||
              !peer
            )
              return;
            const text =
              Buffer.byteLength(result.text) > maxTextBytes
                ? 'The Nesvo result exceeded the supported response size.'
                : result.text;
            emitTool(
              makeActivity({
                id,
                kind: 'tool',
                title,
                status: result.ok ? 'completed' : 'failed',
                detail,
                output: result.ok ? '' : text,
                startedAt: toolActivities.get(id)?.startedAt,
              }),
            );
            try {
              if (result.onAccepted && text === result.text)
                acceptedControls.set(callId, result.onAccepted);
              peer.send({
                id: rpcId,
                result: {
                  contentItems: [{ type: 'inputText', text }],
                  success: result.ok,
                },
              });
            } catch (error) {
              fail(
                error instanceof Error
                  ? error.message
                  : 'Codex tool response failed.',
              );
            }
          });
        return;
      }
      if (message.method === 'item/tool/call') {
        peer.send({
          id: rpcId,
          result: {
            contentItems: [
              { type: 'inputText', text: 'Unsupported Nesvo call.' },
            ],
            success: false,
          },
        });
        throw new Error(
          'Codex returned an unsupported or stale Nesvo tool call.',
        );
      }
      if (message.method === 'mcpServer/elicitation/request') {
        const meta = object(params?.meta);
        const name = meta?.tool_name;
        const server = params?.serverName;
        const detail = JSON.stringify(meta?.tool_params ?? {}, null, 2);
        if (
          !approvedMcpServers ||
          !threadId ||
          !turnId ||
          params?.threadId !== threadId ||
          (params?.turnId != null && params.turnId !== turnId) ||
          params?.mode !== 'form' ||
          meta?.codex_approval_kind !== 'mcp_tool_call' ||
          typeof name !== 'string' ||
          !name ||
          name.length > 150 ||
          typeof server !== 'string' ||
          !Object.hasOwn(approvedMcpServers, server) ||
          detail.length > 100_000
        ) {
          peer.send({
            id: rpcId,
            result: { action: 'decline', content: null },
          });
          throw new Error(
            'Codex requested MCP input that could not be approved in this turn.',
          );
        }
        approvals.set(id, { rpcId, threadId, turnId, mcp: true });
        const toolInput = object(meta?.tool_params) ?? {};
        const requestApproval = () =>
          emit({
            type: 'approval',
            approval: {
              id,
              kind: 'tool',
              title: `Use MCP tool ${server} / ${name}`,
              detail,
              directory: options.directory,
            },
            subject: {
              tool: `mcp__${server}__${name}`,
              input: toolInput,
            },
          });
        const definition = object(grantDefinitions?.[server]);
        const grant = options.readonlyMcpGrant;
        if (
          options.mode === 'read-only' &&
          grant &&
          definition &&
          grantTransport(definition) &&
          grant.candidate(server, name)
        ) {
          const liveThread = threadId;
          const liveTurn = turnId;
          void codexGrantInventory(peer, server, liveThread)
            .then(
              tools => {
                if (
                  stopped ||
                  failure ||
                  threadId !== liveThread ||
                  turnId !== liveTurn ||
                  !approvals.has(id)
                )
                  return;
                let accepted = false;
                try {
                  accepted = grant.allow(server, name, toolInput, {
                    definition,
                    tools,
                  });
                } catch {
                  accepted = false;
                }
                if (!accepted) return requestApproval();
                approvals.delete(id);
                peer?.send({
                  id: rpcId,
                  result: { action: 'accept', content: {} },
                });
              },
              () => {
                if (
                  !stopped &&
                  !failure &&
                  threadId === liveThread &&
                  turnId === liveTurn &&
                  approvals.has(id)
                )
                  requestApproval();
              },
            )
            .catch(() => undefined);
        } else requestApproval();
        return;
      }
      const command =
        message.method === 'item/commandExecution/requestApproval';
      const file = message.method === 'item/fileChange/requestApproval';
      if (!command && !file) return rejectRequest(peer, message);
      if (
        command &&
        options.commandRules &&
        options.turnSandbox === 'read-only' &&
        threadId &&
        params?.threadId === threadId &&
        params.turnId === turnId &&
        typeof params.command === 'string'
      ) {
        const verdict = options.commandRules.decide(params.command);
        peer.send({
          id: rpcId,
          result: { decision: verdict.allowed ? 'accept' : 'decline' },
        });
        return;
      }
      if (
        options.mode !== 'supervised' ||
        !threadId ||
        !turnId ||
        params?.threadId !== threadId ||
        params.turnId !== turnId ||
        typeof params.itemId !== 'string' ||
        !params.itemId ||
        (command &&
          params.environmentId != null &&
          params.environmentId !== 'local') ||
        (command && params.networkApprovalContext != null) ||
        (command && params.kind !== undefined && params.kind !== 'command') ||
        (file && params.grantRoot != null)
      ) {
        peer.send({ id: rpcId, result: { decision: 'decline' } });
        throw new Error(
          'Codex requested unsupported permissions or an approval outside the active thread and turn.',
        );
      }
      const item = items.get(params.itemId);
      const reviewableChanges =
        item?.type === 'fileChange' &&
        Array.isArray(item.changes) &&
        item.changes.length > 0 &&
        item.changes.every(value => {
          const change = object(value);
          return (
            typeof change?.path === 'string' &&
            change.path.trim().length > 0 &&
            typeof change.diff === 'string' &&
            change.diff.trim().length > 0 &&
            object(change.kind) !== null
          );
        });
      const changes =
        reviewableChanges && Array.isArray(item?.changes)
          ? item.changes
              .map(object)
              .map(
                change =>
                  `${JSON.stringify(change?.kind)} ${String(change?.path)}\n${String(change?.diff)}`,
              )
              .join('\n')
          : '';
      const detail = [
        command && typeof params.command === 'string'
          ? params.command
          : changes,
        typeof params.reason === 'string' ? params.reason : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      const directory =
        typeof params.cwd === 'string' ? params.cwd : options.directory;
      if (
        (command &&
          (typeof params.command !== 'string' || !params.command.trim())) ||
        (file && !reviewableChanges) ||
        detail.length > 100_000 ||
        directory.length > 4096 ||
        !isAbsolute(directory) ||
        (params.cwd != null && typeof params.cwd !== 'string')
      ) {
        peer.send({ id: rpcId, result: { decision: 'decline' } });
        throw new Error(
          'Codex returned an approval without complete reviewable details within the supported size.',
        );
      }
      approvals.set(id, { rpcId, threadId, turnId });
      emit({
        type: 'approval',
        approval: {
          id,
          kind: command ? 'command' : 'file-change',
          title: command ? 'Run command' : 'Change files',
          detail,
          directory,
        },
        ...(command && typeof params.command === 'string'
          ? { subject: { tool: 'Bash', input: { command: params.command } } }
          : {}),
      });
      return;
    }
    if (
      options.compact &&
      !turnId &&
      message.method === 'turn/started' &&
      params?.threadId === threadId
    ) {
      const turn = object(params.turn);
      if (typeof turn?.id !== 'string' || !turn.id || turn.id.length > 200)
        throw new Error('Codex returned an invalid compaction turn.');
      turnId = turn.id;
      return;
    }
    if (message.method === 'account/rateLimits/updated' && turnId) {
      const limits = object(params?.rateLimits);
      if (limits?.limitId == null || limits.limitId === 'codex')
        accountLimitReset = codexRateLimitReset(limits);
      return;
    }
    if (!params || params.threadId !== threadId || !turnId) return;
    if (message.method === 'serverRequest/resolved') {
      const control =
        typeof params.requestId === 'string' ||
        typeof params.requestId === 'number'
          ? pendingControls.get(params.requestId)
          : undefined;
      if (control) {
        pendingControls.delete(params.requestId as RpcId);
        control.abort();
        return;
      }
      if (
        typeof params.requestId === 'string' ||
        typeof params.requestId === 'number'
      )
        resolveApproval(approvalId(params.requestId));
      return;
    }
    if (message.method === 'turn/completed') {
      const turn = object(params.turn);
      if (turn?.id !== turnId) return;
      delegationController.abort();
      for (const id of approvals.keys()) resolveApproval(id);
      const usage = codexTurnUsage(firstTokens, latestTokens, turn);
      if (
        askedQuestion &&
        (turn.status === 'interrupted' || turn.status === 'completed')
      )
        confirmTurn({ status: 'completed', error: null, usage });
      else if (turn.status === 'completed' && options.compact)
        confirmTurn(
          compacted
            ? { status: 'completed', error: null, usage, compacted: true }
            : {
                status: 'failed',
                error: 'Codex did not compact the conversation.',
                usage,
              },
        );
      else if (turn.status === 'completed')
        confirmTurn(
          lastText
            ? {
                status: 'completed',
                error: null,
                usage,
                ...(options.outputSchema
                  ? { structured: constrainedMessage(messages) }
                  : {}),
              }
            : {
                status: 'failed',
                error: 'Codex completed without an assistant response.',
                usage,
              },
        );
      else if (turn.status === 'interrupted')
        confirmTurn(
          stopped
            ? { status: 'stopped', error: null, usage }
            : {
                status: 'interrupted',
                interruption: 'provider-disconnected',
                failureCause: providerDisconnectCause('Codex'),
                error:
                  'Codex interrupted the turn before confirming its outcome. Inspect the workspace before continuing.',
                usage,
              },
        );
      else {
        const error = object(turn.error);
        confirmTurn({
          usage,
          status: 'failed',
          failureCause: codexTurnFailureCause(error, accountLimitReset),
          ...(error?.codexErrorInfo === 'usageLimitExceeded'
            ? { limit: { resetsAt: null } }
            : {}),
          error: safeMessage(
            typeof error?.message === 'string'
              ? error.message
              : 'Codex did not complete the turn.',
          ),
        });
      }
      return;
    }
    if (params.turnId !== turnId) return;
    if (message.method === 'thread/tokenUsage/updated') {
      const snapshot = codexTokenSnapshot(params);
      if (snapshot) {
        firstTokens ??= snapshot;
        latestTokens = snapshot;
      }
      return;
    }
    if (
      message.method === 'item/started' ||
      message.method === 'item/completed'
    ) {
      const item = object(params.item);
      if (!item || typeof item.id !== 'string' || typeof item.type !== 'string')
        throw new Error('Codex returned an invalid turn item.');
      if (
        message.method === 'item/completed' &&
        item.type === 'dynamicToolCall'
      ) {
        const accepted = acceptedControls.get(item.id);
        acceptedControls.delete(item.id);
        if (accepted && item.status === 'completed' && item.success !== false) {
          try {
            accepted();
          } catch {}
        }
      }
      if (item.type === 'contextCompaction') {
        if (message.method === 'item/completed') compacted = true;
        else emit({ type: 'activity', text: 'Compacting conversation…' });
        return;
      }
      if (items.size >= 2000 && !items.has(item.id))
        throw new Error('Codex turn exceeded the supported item count.');
      items.set(item.id, item);
      recordTool(item, message.method === 'item/completed');
      if (item.type === 'agentMessage') {
        if (item.delivery === 'async') {
          ignoredItems.add(item.id);
          messages.delete(item.id);
        } else if (!ignoredItems.has(item.id)) {
          if (typeof item.text !== 'string')
            throw new Error('Codex returned invalid assistant text.');
          messages.set(item.id, item.text);
        }
        publish();
      } else if (
        message.method === 'item/started' &&
        ['commandExecution', 'fileChange', 'webSearch', 'mcpToolCall'].includes(
          item.type,
        )
      ) {
        emit({
          type: 'activity',
          text:
            item.type === 'commandExecution'
              ? 'Running command'
              : item.type === 'fileChange'
                ? 'Editing files'
                : item.type === 'webSearch'
                  ? 'Searching the web'
                  : 'Using tool',
        });
      }
    } else if (message.method === 'item/commandExecution/outputDelta') {
      if (typeof params.itemId !== 'string' || typeof params.delta !== 'string')
        throw new Error('Codex returned invalid command output.');
      const activity = toolActivities.get(params.itemId);
      if (!activity) return;
      let output = (toolOutput.get(params.itemId) ?? '') + params.delta;
      let truncated = activity.truncated;
      if (output.length > activityLimits.output * 2) {
        const newline = output.indexOf(
          '\n',
          output.length - activityLimits.output * 2,
        );
        output =
          newline === -1
            ? '[Output omitted: a line exceeded the supported size.]\n'
            : output.slice(newline + 1);
        truncated = true;
      }
      toolOutput.set(params.itemId, output);
      emitTool(makeActivity({ ...activity, output, truncated }));
    } else if (message.method === 'item/agentMessage/delta') {
      if (typeof params.itemId !== 'string' || typeof params.delta !== 'string')
        throw new Error('Codex returned invalid text streaming data.');
      if (
        !ignoredItems.has(params.itemId) &&
        items.get(params.itemId)?.type === 'agentMessage'
      ) {
        messages.set(
          params.itemId,
          (messages.get(params.itemId) ?? '') + params.delta,
        );
        publish();
      }
    } else if (message.method === 'error' && params.willRetry !== true) {
      const error = object(params.error);
      fail(
        typeof error?.message === 'string'
          ? error.message
          : 'Codex could not continue. Check account limits and authentication.',
        codexTurnFailureCause(error, accountLimitReset),
      );
    }
  };
  const done = (async (): Promise<CodexResult> => {
    const inactivityLimit = providerInactivityLimit();
    watchdog = watchInactivity({
      limitMs: inactivityLimit,
      isWaiting: () => approvals.size > 0 || pendingControls.size > 0,
      onInactive: () => fail(inactivityFailure('Codex', inactivityLimit)),
    });
    let processClosureConfirmed = false;
    let result: CodexResult;
    try {
      if (!isAbsolute(options.directory))
        throw new Error('Codex working directory must be an absolute path.');
      if (
        options.skillId !== undefined &&
        (typeof options.skillId !== 'string' ||
          !options.skillId ||
          options.skillId.length > 8192)
      )
        throw new Error(
          'The selected skill identifier is invalid. Refresh skills and select it again.',
        );
      if (!['read-only', 'supervised', 'full-access'].includes(options.mode))
        throw new Error('Unsupported Codex permission mode.');
      if (options.compact && (!options.resume || options.fork))
        throw new Error('There is no Codex conversation to compact yet.');
      if (
        (options.resume || options.fork) &&
        (!options.sessionId || options.sessionId.length > 200)
      )
        throw new Error('A valid Codex provider thread ID is required.');
      const executable = await executablePath();
      if (stopped) return { status: 'stopped', error: null };
      if (!executable)
        throw new Error(
          'Install the native Codex CLI and sign in with codex login.',
        );
      const unattended =
        !options.mcpTurn ||
        (!options.stepIntegrations &&
          (options.outputSchema !== undefined ||
            options.turnSandbox === 'read-only' ||
            options.instructionsOnly)) ||
        options.fork ||
        options.compact;
      peer = rpcPeer(
        executable,
        options.directory,
        consume,
        [],
        options.environment,
      );
      await initialize(peer);
      const status = await readAccountAndModels(peer);
      if (status.status !== 'ready')
        throw new Error(status.detail ?? 'Codex is unavailable.');
      const entry = status.models.find(model => model.id === options.model);
      if (!entry)
        throw new Error(
          'Unsupported Codex model. Refresh the available model list.',
        );
      if (
        options.effort &&
        !entry.efforts?.options.some(option => option.id === options.effort)
      )
        throw new Error(
          'Codex no longer reports the selected reasoning effort. Refresh the available model list.',
        );
      const configured = await codexServerDefinitions(peer, options.directory);
      const readOnly = options.mode === 'read-only';
      const nativeMcpApproval =
        !unattended && (await supportsMcpElicitation(peer));
      const isolateTools = unattended || (readOnly && !nativeMcpApproval);
      const mcpOnlyApprovals = readOnly && !isolateTools;
      const hooksOff = isolateTools || readOnly;
      const features =
        options.summaryInstructions || options.isolatedContext
          ? [...isolatedFeatures, 'shell_tool']
          : hooksOff
            ? isolatedFeatures
            : featuresWithoutHooks;
      const disabledServers = isolateTools
        ? Object.keys(configured)
        : options.mcpAllowed
          ? Object.keys(configured).filter(
              name => !options.mcpAllowed!.includes(name),
            )
          : null;
      const bootstrapExit = await peer.closeIdle();
      if (!bootstrapExit.confirmed)
        throw new Error(
          'Codex inspection process closure could not be confirmed.',
        );
      if (stopped || failure) throw new Error(failure ?? 'Stopped.');
      const integrations = isolateTools ? undefined : await options.mcpTurn?.();
      const processOverrides: string[] = [];
      const projectServers = integrations?.projectServers ?? {};
      const threadIntegrations = Object.fromEntries(
        Object.entries(projectServers).map(([name, value]) => [
          'mcp_servers.' + name,
          value,
        ]),
      );
      if (
        integrations &&
        !hooksOff &&
        Object.keys(integrations.projectHooks).length
      )
        threadIntegrations.hooks = integrations.projectHooks;
      const expected = {
        ...configured,
        ...Object.fromEntries(
          Object.entries(projectServers).map(([name, value]) => [
            name,
            { ...object(configured[name]), ...object(value) },
          ]),
        ),
      };
      if (mcpOnlyApprovals) grantDefinitions = structuredClone(expected);
      if (mcpOnlyApprovals) {
        for (const [name, config] of Object.entries(activeServers(expected))) {
          const definition = object(config)!;
          const tools = object(definition.tools) ?? {};
          const policy = {
            default_tools_approval_mode: 'prompt',
            ...(Object.keys(tools).length
              ? {
                  tools: Object.fromEntries(
                    Object.entries(tools).map(([tool, value]) => [
                      tool,
                      { ...object(value), approval_mode: 'prompt' },
                    ]),
                  ),
                }
              : {}),
          };
          expected[name] = { ...object(expected[name]), ...policy };
          const key = 'mcp_servers.' + name;
          if (Object.hasOwn(projectServers, name))
            threadIntegrations[key] = {
              ...object(projectServers[name]),
              ...policy,
            };
          else {
            threadIntegrations[key + '.default_tools_approval_mode'] = 'prompt';
            if (policy.tools) threadIntegrations[key + '.tools'] = policy.tools;
          }
        }
        processOverrides.push(
          '-c',
          'approval_policy=' + tomlInline(mcpOnlyApprovalPolicy),
        );
      }
      const verifyDefinitions = async () => {
        if (!integrations || !peer) return;
        if (
          !isDeepStrictEqual(integrations, await options.mcpTurn?.()) ||
          !isDeepStrictEqual(
            activeServers(configured),
            activeServers(
              await codexServerDefinitions(peer, options.directory),
            ),
            { skipPrototype: true },
          )
        )
          throw new Error(
            'Codex MCP servers or hooks changed while preparing the turn. Send the message again.',
          );
      };
      peer = rpcPeer(
        executable,
        options.directory,
        consume,
        disabledServers,
        options.environment,
        processOverrides,
        features,
      );
      await initialize(
        peer,
        options.experimentalApi === true || mcpOnlyApprovals,
      );
      await verifyCodexToolPolicy(
        peer,
        options.directory,
        Boolean(disabledServers),
        hooksOff,
        !!options.summaryInstructions,
      );
      if (mcpOnlyApprovals) {
        const loaded = await peer.request('config/read', {
          includeLayers: false,
          cwd: options.directory,
        });
        if (
          !isDeepStrictEqual(
            object(loaded.config)?.approval_policy,
            mcpOnlyApprovalPolicy,
          ) ||
          !(await supportsMcpElicitation(peer))
        )
          throw new Error(
            'Codex could not verify a read-only approval policy for MCP tools.',
          );
      }
      if (nativeMcpApproval && !isolateTools)
        approvedMcpServers = activeServers(expected);
      if (
        options.skillRoots !== undefined &&
        (!Array.isArray(options.skillRoots) || options.skillRoots.length > 0)
      )
        await registerCodexSkillRoots(peer, options.skillRoots, () => {
          if (stopped || failure) throw new Error(failure ?? 'Stopped.');
        });
      if (stopped || failure) throw new Error(failure ?? 'Stopped.');
      const skill =
        options.skillId === undefined
          ? null
          : await resolveCodexSkill(peer, options.directory, options.skillId);
      if (stopped || failure) throw new Error(failure ?? 'Stopped.');
      if (skill) {
        try {
          await options.onSkillResolved?.(skill);
        } catch {
          throw new Error(
            'The selected skill could not be verified or saved. No provider turn was started.',
          );
        }
      }
      if (stopped || failure) throw new Error(failure ?? 'Stopped.');
      const fullAccess = options.mode === 'full-access';
      const requireFullAccess = () => {
        if (!fullAccess) return;
        if (!options.assertFullAccess)
          throw new Error('Full access requires session confirmation.');
        options.assertFullAccess();
      };
      const approvalPolicy = fullAccess
        ? 'never'
        : readOnly
          ? mcpOnlyApprovals
            ? mcpOnlyApprovalPolicy
            : 'never'
          : 'untrusted';
      const sandboxPolicy =
        options.mode === 'read-only'
          ? { type: 'readOnly', networkAccess: false }
          : fullAccess
            ? { type: 'dangerFullAccess' }
            : {
                type: 'workspaceWrite',
                writableRoots: [options.directory],
                networkAccess: false,
                excludeTmpdirEnvVar: true,
                excludeSlashTmp: true,
              };
      const readOnlyTurn = options.turnSandbox === 'read-only';
      const turnApprovalPolicy = readOnlyTurn
        ? options.commandRules
          ? 'untrusted'
          : 'never'
        : approvalPolicy;
      const turnSandboxPolicy = readOnlyTurn
        ? { type: 'readOnly', networkAccess: false }
        : sandboxPolicy;
      const model = options.model === 'default' ? {} : { model: options.model };
      const effort = options.effort ? { effort: options.effort } : {};
      const hookStates = hooksOff
        ? {}
        : await codexHookStates(peer, options.directory);
      if (Object.keys(hookStates).length) {
        const hooks = object(threadIntegrations.hooks);
        if (hooks) threadIntegrations.hooks = { ...hooks, state: hookStates };
        else threadIntegrations['hooks.state'] = hookStates;
      }
      await verifyDefinitions();
      if (stopped || failure) throw new Error(failure ?? 'Stopped.');
      requireFullAccess();
      const threadRequest = peer.request(
        options.fork
          ? 'thread/fork'
          : options.resume
            ? 'thread/resume'
            : 'thread/start',
        {
          ...(options.resume || options.fork
            ? { threadId: options.sessionId, excludeTurns: true }
            : {}),
          ...model,
          ...(options.summaryInstructions
            ? {
                ephemeral: true,
                developerInstructions: options.summaryInstructions,
              }
            : {}),
          ...(!options.resume && !options.fork && options.controlTools?.length
            ? {
                dynamicTools: [
                  {
                    type: 'namespace',
                    name: SESSION_CONTROL_NAMESPACE,
                    description: 'Nesvo tools for this session.',
                    tools: options.controlTools.map(tool => ({
                      type: 'function',
                      name: tool.name,
                      description: tool.description,
                      inputSchema: tool.inputSchema,
                    })),
                  },
                ],
              }
            : {}),
          cwd: options.directory,
          approvalPolicy,
          approvalsReviewer: 'user',
          sandbox: readOnly
            ? 'read-only'
            : fullAccess
              ? 'danger-full-access'
              : 'workspace-write',
          config: {
            ...toolPolicyConfig(features),
            ...threadIntegrations,
            ...(options.effort
              ? { model_reasoning_effort: options.effort }
              : {}),
            ...(options.instructionsOnly ? { project_doc_max_bytes: 0 } : {}),
            ...(disabledServers
              ? {
                  mcp_servers: Object.fromEntries(
                    disabledServers.map(name => [name, { enabled: false }]),
                  ),
                }
              : {}),
            notify: [],
            allow_login_shell: false,
            sandbox_workspace_write: {
              writable_roots: [options.directory],
              network_access: false,
              exclude_tmpdir_env_var: true,
              exclude_slash_tmp: true,
            },
          },
        },
      );
      const response = await threadRequest.catch(error => {
        if (
          error instanceof CodexRpcError &&
          Object.keys(threadIntegrations).length
        )
          throw new Error(
            'Codex could not apply the reviewed MCP or hook settings.',
          );
        throw error;
      });
      const thread = object(response.thread);
      const sandbox = object(response.sandbox);
      if (
        typeof thread?.id !== 'string' ||
        !thread.id ||
        thread.id.length > 200 ||
        typeof response.model !== 'string' ||
        (options.summaryInstructions && thread.path !== null) ||
        (options.resume && thread.id !== options.sessionId) ||
        (options.fork && thread.id === options.sessionId)
      )
        throw new Error('Codex returned an invalid or mismatched thread.');
      if (
        !isDeepStrictEqual(response.approvalPolicy, approvalPolicy) ||
        sandbox?.type !== sandboxPolicy.type ||
        (!fullAccess && sandbox.networkAccess !== false) ||
        (response.approvalsReviewer !== undefined &&
          response.approvalsReviewer !== 'user')
      )
        throw new Error('Codex did not apply the requested permission policy.');
      if (options.effort && response.reasoningEffort !== options.effort)
        throw new Error(
          'Codex did not apply the requested reasoning effort. No provider turn was started.',
        );
      threadId = thread.id;
      if (options.fork) {
        const exit = await peer.closeIdle();
        if (!exit.confirmed)
          throw new Error('Codex fork process closure could not be confirmed.');
        peer = null;
        emit({ type: 'init', sessionId: threadId, model: response.model });
        return { status: 'completed', error: null };
      }
      emit({ type: 'init', sessionId: threadId, model: response.model });
      if (stopped || failure) throw new Error(failure ?? 'Stopped.');
      startingTurn = true;
      if (options.compact) {
        await peer.request('thread/compact/start', { threadId });
        startingTurn = false;
        for (const message of queued.splice(0)) consume(message);
        result = await Promise.race([
          turnDone,
          peer.failure.then(codexPeerFailure),
        ]);
      } else {
        await verifyDefinitions();
        if (stopped || failure) throw new Error(failure ?? 'Stopped.');
        requireFullAccess();
        const started = await peer.request('turn/start', {
          threadId,
          input: codexTurnInput(options.prompt, options.images ?? [], skill),
          cwd: options.directory,
          approvalPolicy: turnApprovalPolicy,
          approvalsReviewer: 'user',
          sandboxPolicy: turnSandboxPolicy,
          ...model,
          ...effort,
          ...(options.outputSchema
            ? { outputSchema: options.outputSchema }
            : {}),
        });
        const turn = object(started.turn);
        if (typeof turn?.id !== 'string' || !turn.id || turn.id.length > 200)
          throw new Error('Codex returned an invalid turn.');
        turnId = turn.id;
        startingTurn = false;
        for (const message of queued.splice(0)) consume(message);
        result = await Promise.race([
          turnDone,
          peer.failure.then(codexPeerFailure),
        ]);
      }
    } catch (error) {
      if (
        options.fork &&
        error instanceof CodexRpcError &&
        error.code === -32601
      )
        failure = 'This Codex version does not support native thread forking.';
      if (
        options.compact &&
        error instanceof CodexRpcError &&
        error.code === -32601
      )
        failure =
          'This Codex version cannot compact the conversation. Update the CLI.';
      result = failure
        ? { status: 'failed', error: failure }
        : stopped
          ? { status: 'stopped', error: null }
          : codexPeerFailure(error);
    } finally {
      watchdog.stop();
      finished = true;
      delegationController.abort();
      for (const id of approvals.keys()) resolveApproval(id);
      const exit = await peer?.close();
      processClosureConfirmed = !!exit?.confirmed;
      if (exit && !exit.confirmed) {
        failure = 'Codex process closure could not be confirmed after cleanup.';
        failureCause = undefined;
      }
    }
    return failure
      ? { status: 'failed', error: failure, failureCause }
      : outcome.confirmed?.status === 'completed' ||
          outcome.confirmed?.status === 'failed'
        ? {
            ...outcome.confirmed,
            ...(processClosureConfirmed && outcome.confirmed.status === 'failed'
              ? { processClosureConfirmed: true as const }
              : {}),
          }
        : stopped
          ? { status: 'stopped', error: null }
          : {
              ...result,
              ...(processClosureConfirmed && result.status !== 'completed'
                ? { processClosureConfirmed: true as const }
                : {}),
            };
  })();
  return {
    done,
    steer: async (text, signal) => {
      const expectedTurnId = turnId;
      const activePeer = peer;
      if (stopped || finished || outcome.confirmed || signal.aborted)
        return { status: 'stale-run' };
      if (options.compact || options.fork)
        return {
          status: 'unsupported',
          reason: 'This Codex operation does not accept steering.',
        };
      if (
        !activePeer ||
        !threadId ||
        !expectedTurnId ||
        startingTurn ||
        approvals.size
      )
        return { status: 'busy' };
      try {
        const result = await activePeer.request('turn/steer', {
          threadId,
          expectedTurnId,
          input: [{ type: 'text', text, text_elements: [] }],
        });
        return result.turnId === expectedTurnId
          ? { status: 'steered', deliveredAt: new Date().toISOString() }
          : { status: 'delivery-unknown' };
      } catch (error) {
        if (error instanceof CodexRpcError) {
          if (error.code === -32601)
            return {
              status: 'unsupported',
              reason:
                'The installed Codex app-server does not implement turn/steer.',
            };
          if (
            /^\s*(?:no active turn|active turn id .* does not match expected turn id|expected turn id .* but got|turn id mismatch)\b/i.test(
              error.message,
            )
          )
            return { status: 'stale-run' };
        }
        return { status: 'delivery-unknown' };
      }
    },
    stop: () => {
      stopTask ??= (async () => {
        stopped = true;
        delegationController.abort();
        resolveTurn({ status: 'stopped', error: null });
        for (const id of approvals.keys()) resolveApproval(id);
        if (peer && threadId && turnId)
          await Promise.race([
            peer
              .request('turn/interrupt', { threadId, turnId })
              .catch(() => undefined),
            wait(300),
          ]);
        await peer?.close();
        await done;
      })();
      return stopTask;
    },
    respondApproval: (requestId, decision) => {
      const pending = approvals.get(requestId);
      if (decision !== 'accept' && decision !== 'decline')
        throw new Error('Unsupported Codex approval decision.');
      if (
        stopped ||
        finished ||
        failure ||
        !peer ||
        !pending ||
        pending.threadId !== threadId ||
        pending.turnId !== turnId
      )
        throw new Error('Codex approval is no longer pending for this turn.');
      try {
        peer.send({
          id: pending.rpcId,
          result: pending.mcp
            ? {
                action: decision === 'accept' ? 'accept' : 'decline',
                content: decision === 'accept' ? {} : null,
              }
            : { decision },
        });
        resolveApproval(requestId);
      } catch (error) {
        fail(
          error instanceof Error
            ? error.message
            : 'Codex approval response failed.',
        );
        throw error;
      }
    },
  };
}
