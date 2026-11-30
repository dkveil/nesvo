import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import type {
  TerminalEnvironmentProbe,
  TerminalEnvironmentProbeInput,
  EnvironmentAttempt,
  EnvironmentRefreshTrigger,
  EnvironmentSource,
  ShellKind,
  ShellOrigin,
  TerminalEnvironmentDiagnostics,
} from '@nesvo/contracts';
import { DEFAULT_VISIBLE_TOOLS } from '@nesvo/contracts';
import {
  accountHome,
  captureLoginShell,
  CAPTURE_NEUTRALIZERS,
  listShellCandidates,
  stopCaptures,
  type CaptureOutcome,
  type CaptureRequest,
  type ShellCandidate,
} from './capture';
import {
  childEnvironment,
  composeEnvironment,
  definedEnvironment,
  pathKeyOf,
  type ChildOptions,
  type Environment,
  type PathEntry,
} from './compose';
import { findExecutable } from './executables';
import { shellKindOf } from './shell-syntax';
import { fallbackDirectories, profileFilesFor } from './known-locations';

export const HANDOVER_VARIABLE = 'NESVO_ENVIRONMENT_HANDOVER';
const FRESHNESS_CHECK_MS = 1000;
export const SLOW_CAPTURE_WARNING_MS = 2000;

export type EnvironmentConfiguration = {
  shell: () => ShellCandidate | null;
  loadProfile: () => boolean;
  pathDirectories: () => { setting: readonly string[]; profile: readonly string[] };
  additions: () => Readonly<Environment>;
  removals: () => readonly string[];
  tools: () => readonly { name: string; origin: 'setting' | 'worktree-provider' | 'recipe' }[];
};

export type Launch = TerminalEnvironmentDiagnostics['launch'];

export type Handover = {
  source: EnvironmentSource;
  shell: string | null;
  shellKind: ShellKind | null;
  shellOrigin: ShellOrigin;
  loadProfile: boolean;
  durationMs: number | null;
  capturedAt: string;
  attempts: EnvironmentAttempt[];
  inheritedNames: string[];
  inheritedPath: string;
  fallbackPath: string | null;
  launch: Launch;
  openFiles: number | null;
  umask: string | null;
};

type Captured = {
  source: EnvironmentSource;
  variables: Environment | null;
  fallbackPath: string | null;
  shell: string | null;
  shellKind: ShellKind | null;
  shellOrigin: ShellOrigin;
  loadProfile: boolean;
  durationMs: number | null;
  capturedAt: string;
  attempts: EnvironmentAttempt[];
  capturedBy: 'desktop' | 'host';
  openFiles: number | null;
  umask: string | null;
};

type FileStamp = { path: string; exists: boolean; stamp: string; hash: string };

const emptyConfiguration: EnvironmentConfiguration = {
  shell: () => null,
  loadProfile: () => true,
  pathDirectories: () => ({ setting: [], profile: [] }),
  additions: () => ({}),
  removals: () => [],
  tools: () => [],
};

const stampOf = (path: string): FileStamp => {
  try {
    const stat = statSync(path);
    const stamp = `${stat.mtimeMs}:${stat.size}`;
    return {
      path,
      exists: true,
      stamp,
      hash: createHash('sha256').update(readFileSync(path)).digest('hex'),
    };
  } catch {
    return { path, exists: false, stamp: 'missing', hash: 'missing' };
  }
};

export const encodeHandover = (handover: Handover) =>
  Buffer.from(JSON.stringify(handover)).toString('base64');

const decodeHandover = (value: string | undefined): Handover | null => {
  if (!value) return null;
  try {
    return JSON.parse(Buffer.from(value, 'base64').toString('utf8')) as Handover;
  } catch {
    return null;
  }
};

export type CaptureOptions = Pick<
  CaptureRequest,
  'run' | 'readLaunchctlPath' | 'systemUptime'
>;

export class TerminalEnvironment {
  private platform: NodeJS.Platform = process.platform;
  private inherited: Environment = definedEnvironment(process.env);
  private configuration = emptyConfiguration;
  private captured: Captured | null = null;
  private composed: ReturnType<typeof composeEnvironment> | null = null;
  private files: FileStamp[] = [];
  private checkedAt = 0;
  private inFlight: Promise<void> | null = null;
  private launch: Launch = { state: 'not-applicable', location: null };
  private refreshState: TerminalEnvironmentDiagnostics['refresh'] = {
    state: 'idle',
    trigger: 'start',
    failure: null,
    attemptedAt: null,
  };
  private previousMultishell: string | undefined;
  private captureOptions: CaptureOptions = {};
  private listeners = new Set<(trigger: EnvironmentRefreshTrigger) => void>();

  reset(
    environment: NodeJS.ProcessEnv = process.env,
    platform: NodeJS.Platform = process.platform,
    options: CaptureOptions = {},
  ) {
    const handover = decodeHandover(environment[HANDOVER_VARIABLE]);
    const values = definedEnvironment(environment);
    delete values[HANDOVER_VARIABLE];
    this.platform = platform;
    this.captureOptions = options;
    this.configuration = emptyConfiguration;
    this.composed = null;
    this.files = [];
    this.checkedAt = 0;
    this.inFlight = null;
    if (handover) {
      this.inherited = Object.fromEntries(
        handover.inheritedNames.flatMap(name =>
          values[name] === undefined ? [] : [[name, values[name]]],
        ),
      );
      this.inherited[pathKeyOf(this.inherited)] = handover.inheritedPath;
      this.launch = handover.launch;
      this.captured = {
        source: handover.source,
        variables: handover.source === 'login-shell' ? values : null,
        fallbackPath: handover.fallbackPath,
        shell: handover.shell,
        shellKind: handover.shellKind,
        shellOrigin: handover.shellOrigin,
        loadProfile: handover.loadProfile,
        durationMs: handover.durationMs,
        capturedAt: handover.capturedAt,
        attempts: handover.attempts,
        capturedBy: 'desktop',
        openFiles: handover.openFiles,
        umask: handover.umask,
      };
    } else {
      this.inherited = values;
      this.launch = { state: 'not-applicable', location: null };
      this.captured = null;
    }
    this.stampFiles();
    return this;
  }

  configure(configuration: Partial<EnvironmentConfiguration>) {
    this.configuration = { ...emptyConfiguration, ...configuration };
    this.composed = null;
  }

  onRefresh(listener: (trigger: EnvironmentRefreshTrigger) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private home() {
    return this.inherited.HOME || accountHome();
  }

  private captureDisabled() {
    return this.inherited.NESVO_LOGIN_SHELL?.trim() === 'off';
  }

  private requestedShell(): ShellCandidate | null {
    const override = this.inherited.NESVO_LOGIN_SHELL?.trim();
    if (override && override !== 'off')
      return { shell: override, origin: 'setting' };
    return this.configuration.shell();
  }

  async initialize() {
    const wanted = this.requestedShell();
    const reuse =
      this.captured?.capturedBy === 'desktop' &&
      (!wanted || wanted.shell === this.captured.shell) &&
      this.captured.loadProfile === this.configuration.loadProfile();
    if (reuse) {
      this.composed = null;
      this.stampFiles();
      return;
    }
    await this.refresh('start');
  }

  whenReady(): Promise<void> {
    return this.inFlight ?? Promise.resolve();
  }

  close() {
    stopCaptures();
  }

  refresh(trigger: EnvironmentRefreshTrigger): Promise<void> {
    if (this.inFlight) return this.inFlight;
    this.refreshState = {
      state: 'refreshing',
      trigger,
      failure: this.refreshState.failure,
      attemptedAt: new Date().toISOString(),
    };
    this.inFlight = this.capture(trigger === 'start')
      .then(next => {
        const failed =
          next.source !== 'login-shell' &&
          this.captured?.source === 'login-shell' &&
          trigger !== 'start';
        if (failed) {
          this.refreshState = {
            state: 'failed',
            trigger,
            failure:
              next.attempts.at(-1)?.detail ??
              'The shell could not be read. The last environment stays in use.',
            attemptedAt: new Date().toISOString(),
          };
          this.captured = { ...this.captured!, attempts: next.attempts };
          return;
        }
        this.previousMultishell = this.captured?.variables?.FNM_MULTISHELL_PATH;
        this.captured = next;
        this.composed = null;
        this.refreshState = {
          state: 'idle',
          trigger,
          failure: null,
          attemptedAt: new Date().toISOString(),
        };
      })
      .finally(() => {
        this.stampFiles();
        this.inFlight = null;
        for (const listener of this.listeners) listener(trigger);
      });
    return this.inFlight;
  }

  private async capture(atStart: boolean): Promise<Captured> {
    const capturedAt = new Date().toISOString();
    const loadProfile = this.configuration.loadProfile();
    const base = {
      capturedAt,
      capturedBy: 'host' as const,
      loadProfile,
      openFiles: null,
      umask: null,
    };
    if (this.platform === 'win32' || this.captureDisabled())
      return {
        ...base,
        source: 'terminal',
        variables: null,
        fallbackPath: null,
        shell: null,
        shellKind: null,
        shellOrigin: 'system-default',
        durationMs: null,
        attempts: [],
      };
    const outcome: CaptureOutcome = await captureLoginShell({
      platform: this.platform,
      candidates: this.inherited.NESVO_LOGIN_SHELL?.trim()
        ? [{ shell: this.inherited.NESVO_LOGIN_SHELL.trim(), origin: 'setting' }]
        : listShellCandidates({
            platform: this.platform,
            configured: this.requestedShell(),
            environment: this.inherited,
          }),
      start: this.inherited,
      loadProfile,
      allowSlowRetry: atStart,
      ...this.captureOptions,
    });
    if (outcome.capture)
      return {
        ...base,
        source: 'login-shell',
        variables: outcome.capture.parsed.variables,
        fallbackPath: null,
        shell: outcome.capture.shell,
        shellKind: outcome.capture.kind,
        shellOrigin: outcome.capture.origin,
        durationMs: outcome.capture.durationMs,
        attempts: outcome.attempts,
        openFiles: outcome.capture.parsed.openFiles,
        umask: outcome.capture.parsed.umask,
      };
    return {
      ...base,
      source: outcome.launchctlPath ? 'launchctl' : 'fallback',
      variables: null,
      fallbackPath: outcome.launchctlPath,
      shell: null,
      shellKind: null,
      shellOrigin: this.requestedShell()?.origin ?? 'shell-variable',
      durationMs: null,
      attempts: outcome.attempts,
    };
  }

  private stampFiles() {
    this.files = profileFilesFor(
      this.captured?.shellKind ?? null,
      this.home(),
      this.inherited,
    ).map(stampOf);
    this.checkedAt = Date.now();
  }

  async ensureFresh() {
    if (this.inFlight) return this.inFlight;
    if (this.captureDisabled() || this.platform === 'win32') return;
    if (Date.now() - this.checkedAt < FRESHNESS_CHECK_MS) return;
    this.checkedAt = Date.now();
    const changed = this.files.some(file => {
      try {
        const stat = statSync(file.path);
        if (`${stat.mtimeMs}:${stat.size}` === file.stamp) return false;
      } catch {
        if (!file.exists) return false;
      }
      return stampOf(file.path).hash !== file.hash;
    });
    if (changed) await this.refresh('profile-change');
  }

  invalidate() {
    this.composed = null;
  }

  private compose() {
    if (this.composed) return this.composed;
    const captured = this.captured;
    const { setting, profile } = this.configuration.pathDirectories();
    const fallbackPath = captured?.fallbackPath ?? '';
    const useFallback = !captured || captured.source !== 'login-shell';
    this.composed = composeEnvironment({
      platform: this.platform,
      inherited: this.inherited,
      captured: captured?.variables ?? null,
      injected: CAPTURE_NEUTRALIZERS,
      pathLayers: {
        setting,
        profile,
        fallback: useFallback
          ? [
              ...fallbackPath.split(':').filter(Boolean),
              ...(this.captureDisabled()
                ? []
                : fallbackDirectories(this.platform, this.home(), this.inherited)),
            ]
          : [],
      },
      previousMultishell: this.previousMultishell,
      removals: this.configuration.removals(),
      additions: this.configuration.additions(),
      home: this.home(),
    });
    return this.composed;
  }

  handover(launch: Launch): Environment {
    const environment = this.host();
    const captured = this.captured;
    const handover: Handover = {
      source: captured?.source ?? 'terminal',
      shell: captured?.shell ?? null,
      shellKind: captured?.shellKind ?? null,
      shellOrigin: captured?.shellOrigin ?? 'system-default',
      loadProfile: captured?.loadProfile ?? true,
      durationMs: captured?.durationMs ?? null,
      capturedAt: captured?.capturedAt ?? new Date().toISOString(),
      attempts: captured?.attempts ?? [],
      inheritedNames: Object.keys(this.inherited),
      inheritedPath: this.inherited[pathKeyOf(this.inherited)] ?? '',
      fallbackPath: captured?.fallbackPath ?? null,
      launch,
      openFiles: captured?.openFiles ?? null,
      umask: captured?.umask ?? null,
    };
    environment[HANDOVER_VARIABLE] = encodeHandover(handover);
    return environment;
  }

  host(): Environment {
    return { ...this.compose().environment };
  }

  path(): string {
    const environment = this.compose().environment;
    return environment[pathKeyOf(environment)] ?? '';
  }

  pathEntries(): PathEntry[] {
    return this.compose().entries;
  }

  ignoredPathEntries() {
    return this.compose().ignored;
  }

  child(options: ChildOptions = {}) {
    return childEnvironment(this.compose().environment, this.platform, options);
  }

  childEnvironment(options: ChildOptions = {}): Environment {
    return this.child(options).environment;
  }

  pick(names: readonly string[]): Environment {
    const environment = this.compose().environment;
    const wanted = new Set(
      names.map(name => (this.platform === 'win32' ? name.toUpperCase() : name)),
    );
    return Object.fromEntries(
      Object.entries(environment).filter(([name]) =>
        wanted.has(this.platform === 'win32' ? name.toUpperCase() : name),
      ),
    );
  }

  limits() {
    return {
      openFiles: this.captured?.openFiles ?? null,
      umask: this.captured?.umask ?? null,
    };
  }

  resolve(name: string) {
    const environment = this.compose().environment;
    return findExecutable(name, this.path(), this.platform, environment.PATHEXT);
  }

  private installedShells(): string[] {
    try {
      return readFileSync('/etc/shells', 'utf8')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.startsWith('/'));
    } catch {
      return [];
    }
  }

  knownShells(): string[] {
    const listed = listShellCandidates({
      platform: this.platform,
      configured: this.requestedShell(),
      environment: this.inherited,
    }).map(candidate => candidate.shell);
    return [...new Set([...listed, ...this.installedShells()])];
  }

  async probe(
    input: TerminalEnvironmentProbeInput,
  ): Promise<TerminalEnvironmentProbe> {
    const environment = this.compose().environment;
    const resolved = input.tool ? this.resolve(input.tool) : null;
    const current = {
      toolDirectory: resolved ? dirname(resolved) : null,
      variablePresent: input.variable ? input.variable in environment : null,
    };
    const listed = listShellCandidates({
      platform: this.platform,
      configured: this.requestedShell(),
      environment: this.inherited,
    });
    const seen = new Set(listed.map(candidate => candidate.shell));
    const installed = this.installedShells().filter(shell => {
      if (seen.has(shell)) return false;
      seen.add(shell);
      return true;
    });
    const candidates = [
      ...listed.map(candidate => ({ ...candidate, installed: false })),
      ...installed.map(shell => ({
        shell,
        origin: 'system-default' as const,
        installed: true,
      })),
    ].slice(0, 8);
    const shells =
      this.platform === 'win32'
        ? []
        : await Promise.all(
            candidates.map(async candidate => {
              const outcome = await captureLoginShell({
                platform: this.platform,
                candidates: [
                  { shell: candidate.shell, origin: candidate.origin },
                ],
                start: this.inherited,
                loadProfile: true,
                allowSlowRetry: false,
                ...this.captureOptions,
                readLaunchctlPath: async () => null,
              });
              const variables = outcome.capture?.parsed.variables;
              const found =
                variables && input.tool
                  ? findExecutable(
                      input.tool,
                      variables[pathKeyOf(variables)] ?? '',
                      this.platform,
                      variables.PATHEXT,
                    )
                  : null;
              return {
                shell: candidate.shell,
                kind: shellKindOf(candidate.shell),
                origin: candidate.installed
                  ? ('installed' as const)
                  : candidate.origin,
                state:
                  outcome.attempts.find(
                    attempt => attempt.step === 'login-shell',
                  )?.state ?? 'failed',
                toolDirectory: found ? dirname(found) : null,
                variablePresent:
                  variables && input.variable
                    ? input.variable in variables
                    : null,
              };
            }),
          );
    const withTool = shells.find(shell => shell.toolDirectory);
    const withVariable = shells.find(shell => shell.variablePresent);
    const suggestion = [
      input.tool && !current.toolDirectory && withTool
        ? `${input.tool} is in ${withTool.toolDirectory} for ${withTool.shell}. Add that directory to Additional PATH directories, or choose ${withTool.shell} as the source shell, then refresh the environment.`
        : input.tool && !current.toolDirectory
          ? `No detected shell on this computer finds ${input.tool}.`
          : null,
      input.variable && !current.variablePresent && withVariable
        ? `${input.variable} is set by ${withVariable.shell}. Choose it as the source shell, or add the variable to Additional variables.`
        : input.variable && !current.variablePresent
          ? `No detected shell on this computer sets ${input.variable}.`
          : null,
    ]
      .filter(Boolean)
      .join(' ');
    return {
      current,
      shells,
      suggestion: (
        suggestion || 'Sessions already receive what you asked about.'
      ).slice(0, 600),
    };
  }

  diagnostics(): TerminalEnvironmentDiagnostics {
    const composed = this.compose();
    const environment = composed.environment;
    const captured = this.captured;
    const toolList = [
      ...DEFAULT_VISIBLE_TOOLS.map(name => ({ name, origin: 'default' as const })),
      ...this.configuration.tools(),
    ];
    const seen = new Set<string>();
    const tools = toolList
      .filter(tool => !seen.has(tool.name) && !!seen.add(tool.name))
      .slice(0, 128)
      .map(tool => ({ ...tool, path: this.resolve(tool.name) }));
    const socket = environment.SSH_AUTH_SOCK;
    let socketExists = false;
    try {
      socketExists = !!socket && statSync(socket).isSocket();
    } catch {
      socketExists = false;
    }
    const platform =
      this.platform === 'darwin' ||
      this.platform === 'linux' ||
      this.platform === 'win32'
        ? this.platform
        : 'other';
    return {
      platform,
      source: captured?.source ?? 'terminal',
      capturedBy: captured?.capturedBy ?? 'host',
      shell: captured?.shell ?? null,
      shellKind: captured?.shellKind ?? null,
      shellOrigin: captured?.shellOrigin ?? 'system-default',
      loadShellProfile: captured?.loadProfile ?? this.configuration.loadProfile(),
      durationMs: captured?.durationMs ?? null,
      slow: (captured?.durationMs ?? 0) > SLOW_CAPTURE_WARNING_MS,
      capturedAt: captured?.capturedAt ?? new Date().toISOString(),
      attempts: (captured?.attempts ?? []).slice(-16),
      refresh: this.refreshState,
      watchedFiles: this.files
        .slice(0, 32)
        .map(({ path, exists }) => ({ path, exists })),
      path: this.path().slice(0, 65_536),
      pathEntries: composed.entries.slice(0, 512).map(entry => ({
        ...entry,
        exists: isDirectory(entry.directory),
      })),
      variableNames: Object.keys(environment).sort().slice(0, 2048),
      removedNames: composed.removed.slice(0, 2048),
      configuredNames: Object.keys(this.configuration.additions()).slice(0, 64),
      tools,
      gitBash: { state: 'not-applicable', path: null },
      sshAgent: socketExists
        ? { state: 'socket', detail: null }
        : {
            state: 'missing',
            detail: socket
              ? 'SSH_AUTH_SOCK names a socket that does not exist.'
              : 'No SSH agent socket is set in the environment.',
          },
      sources: [
        { source: 'sessions', environment: 'full' },
        { source: 'global-workflows', environment: 'full' },
        { source: 'trusted-repository-workflows', environment: 'full' },
        { source: 'untrusted-workflows', environment: 'restricted' },
        { source: 'automations', environment: 'full' },
        { source: 'watchers', environment: 'full' },
        { source: 'worktree-providers', environment: 'full' },
        { source: 'recipes', environment: 'full' },
      ],
      launch: this.launch,
    };
  }
}

const isDirectory = (path: string) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

export const terminalEnvironment = new TerminalEnvironment();
