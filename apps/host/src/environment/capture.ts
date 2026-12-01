import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { statSync } from 'node:fs';
import { homedir, uptime, userInfo } from 'node:os';
import { isAbsolute } from 'node:path';
import type {
  EnvironmentAttempt,
  ShellKind,
  ShellOrigin,
} from '@nesvo/contracts';
import {
  captureArguments,
  captureMarkers,
  parseCaptureOutput,
  shellKindOf,
  type ParsedCapture,
} from './shell-syntax';
import type { Environment } from './compose';

export const LAUNCHD_PATH_QUERY = { command: '/bin/launchctl', args: ['getenv', 'PATH'] } as const;
export const CAPTURE_TIMEOUT_MS = 5000;
export const SLOW_CAPTURE_TIMEOUT_MS = 20_000;
export const TERMINATE_GRACE_MS = 1000;
export const EXITED_OUTPUT_GRACE_MS = 250;
export const SYSTEM_START_WINDOW_SECONDS = 600;
const MAX_CAPTURE_BYTES = 4 * 1024 * 1024;

export const CAPTURE_NEUTRALIZERS: Readonly<Environment> = {
  TERM: 'dumb',
  DISABLE_AUTO_UPDATE: 'true',
  DISABLE_UPDATE_PROMPT: 'true',
  ZSH_TMUX_AUTOSTART: 'false',
  ZSH_TMUX_AUTOSTARTED: 'true',
  TMUX: 'nesvo-environment-read',
  HOMEBREW_NO_AUTO_UPDATE: '1',
};

export type ShellCandidate = { shell: string; origin: ShellOrigin };

export type RawProcessResult = {
  state: 'exited' | 'timed-out' | 'failed';
  stdout: string;
  code: number | null;
  durationMs: number;
};

export type ProcessRunner = (
  command: string,
  args: readonly string[],
  options: {
    env: Environment;
    cwd: string;
    timeoutMs: number;
    encoding?: BufferEncoding;
  },
) => Promise<RawProcessResult>;

const killGroup = (pid: number | undefined, signal: NodeJS.Signals) => {
  if (pid === undefined) return;
  try {
    process.kill(process.platform === 'win32' ? pid : -pid, signal);
  } catch {
    try {
      process.kill(pid, signal);
    } catch {
      return;
    }
  }
};

const activeCaptures = new Set<number>();

export const stopCaptures = () => {
  for (const pid of activeCaptures) killGroup(pid, 'SIGKILL');
  activeCaptures.clear();
};

export const runCaptureProcess: ProcessRunner = (command, args, options) =>
  new Promise(resolve => {
    const started = performance.now();
    const chunks: Buffer[] = [];
    let bytes = 0;
    let timedOut = false;
    let settled = false;
    const child = spawn(command, [...args], {
      cwd: options.cwd,
      env: options.env,
      stdio: ['ignore', 'pipe', 'ignore'],
      detached: process.platform !== 'win32',
      windowsHide: true,
      shell: false,
    });
    if (child.pid !== undefined) activeCaptures.add(child.pid);
    const finish = (state: RawProcessResult['state'], code: number | null) => {
      if (settled) return;
      settled = true;
      if (child.pid !== undefined) activeCaptures.delete(child.pid);
      clearTimeout(timer);
      clearTimeout(forceTimer);
      clearTimeout(exitTimer);
      resolve({
        state,
        stdout: Buffer.concat(chunks).toString(options.encoding ?? 'utf8'),
        code,
        durationMs: Math.round(performance.now() - started),
      });
    };
    let forceTimer: ReturnType<typeof setTimeout> | undefined;
    let exitTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      timedOut = true;
      killGroup(child.pid, 'SIGTERM');
      forceTimer = setTimeout(() => {
        killGroup(child.pid, 'SIGKILL');
        child.stdout?.destroy();
        finish('timed-out', null);
      }, TERMINATE_GRACE_MS);
    }, options.timeoutMs);
    child.stdout?.on('data', (chunk: Buffer) => {
      if (bytes >= MAX_CAPTURE_BYTES) return;
      chunks.push(chunk);
      bytes += chunk.length;
    });
    child.once('error', () => finish('failed', null));
    child.once('exit', code => {
      if (timedOut) return;
      exitTimer = setTimeout(() => {
        killGroup(child.pid, 'SIGKILL');
        child.stdout?.destroy();
        finish('exited', code);
      }, EXITED_OUTPUT_GRACE_MS);
    });
    child.once('close', code => {
      killGroup(child.pid, 'SIGKILL');
      finish(timedOut ? 'timed-out' : 'exited', code);
    });
  });

const accountShell = () => {
  try {
    return userInfo().shell ?? '';
  } catch {
    return '';
  }
};

export const accountHome = () => {
  try {
    return userInfo().homedir || homedir();
  } catch {
    return homedir();
  }
};

export const listShellCandidates = (input: {
  platform: NodeJS.Platform;
  configured: ShellCandidate | null;
  environment: Readonly<Environment>;
  account?: string;
}): ShellCandidate[] => {
  const defaults: ShellCandidate[] =
    input.platform === 'darwin'
      ? [{ shell: '/bin/zsh', origin: 'system-default' }]
      : input.platform === 'win32'
        ? []
        : [{ shell: '/bin/bash', origin: 'system-default' }];
  const ordered: (ShellCandidate | null)[] = [
    input.configured,
    input.environment.SHELL
      ? { shell: input.environment.SHELL.trim(), origin: 'shell-variable' }
      : null,
    { shell: (input.account ?? accountShell()).trim(), origin: 'account' },
    ...defaults,
  ];
  const seen = new Set<string>();
  return ordered.filter((candidate): candidate is ShellCandidate => {
    if (!candidate?.shell || seen.has(candidate.shell)) return false;
    seen.add(candidate.shell);
    return true;
  });
};

export type ShellCapture = {
  shell: string;
  kind: ShellKind;
  origin: ShellOrigin;
  parsed: ParsedCapture;
  durationMs: number;
  startedAgent?: boolean;
};

const elapsedSeconds = (value: string) => {
  const match = /^(?:(?:(\d+)-)?(\d+):)?(\d+):(\d+)$/.exec(value.trim());
  if (!match) return null;
  const [, days, hours, minutes, seconds] = match;
  return (
    Number(days ?? 0) * 86_400 +
    Number(hours ?? 0) * 3600 +
    Number(minutes) * 60 +
    Number(seconds)
  );
};

const processInfo = async (pid: number) => {
  const result = await runCaptureProcess(
    '/bin/ps',
    ['-p', String(pid), '-o', 'etime=', '-o', 'comm='],
    { env: { PATH: '/usr/bin:/bin' }, cwd: '/', timeoutMs: 2000 },
  );
  const line = result.state === 'exited' ? result.stdout.trim() : '';
  const separator = line.search(/\s/);
  if (separator < 0) return null;
  const age = elapsedSeconds(line.slice(0, separator));
  return age === null
    ? null
    : { age, name: line.slice(separator).trim() };
};

export const stopProfileAgent = async (
  variables: Environment,
  start: Readonly<Environment>,
  readMs: number,
) => {
  const pid = Number(variables.SSH_AGENT_PID);
  if (
    !variables.SSH_AGENT_PID ||
    variables.SSH_AGENT_PID === start.SSH_AGENT_PID ||
    !Number.isInteger(pid) ||
    pid <= 1
  )
    return false;
  const info = await processInfo(pid);
  const startedDuringRead =
    !!info &&
    info.name.endsWith('ssh-agent') &&
    info.age <= Math.ceil(readMs / 1000);
  if (!startedDuringRead) return false;
  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    return false;
  }
  delete variables.SSH_AGENT_PID;
  if (start.SSH_AUTH_SOCK) variables.SSH_AUTH_SOCK = start.SSH_AUTH_SOCK;
  else delete variables.SSH_AUTH_SOCK;
  return true;
};

export type CaptureOutcome = {
  capture: ShellCapture | null;
  attempts: EnvironmentAttempt[];
  launchctlPath: string | null;
};

const isExecutable = (path: string) => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};

export type CaptureRequest = {
  platform: NodeJS.Platform;
  candidates: readonly ShellCandidate[];
  start: Readonly<Environment>;
  loadProfile: boolean;
  folder?: string;
  allowSlowRetry: boolean;
  run?: ProcessRunner;
  readLaunchctlPath?: () => Promise<string | null>;
  systemUptime?: () => number;
};

export const isSystemStarting = (systemUptime: () => number = uptime) =>
  systemUptime() < SYSTEM_START_WINDOW_SECONDS;

export const captureLoginShell = async (
  request: CaptureRequest,
): Promise<CaptureOutcome> => {
  const run = request.run ?? runCaptureProcess;
  const attempts: EnvironmentAttempt[] = [];
  let slowRetryUsed = !request.allowSlowRetry;
  const home = request.start.HOME || accountHome();
  for (const candidate of request.candidates) {
    const kind = shellKindOf(candidate.shell);
    if (!isAbsolute(candidate.shell) || !isExecutable(candidate.shell)) {
      attempts.push({
        step: 'login-shell',
        program: candidate.shell,
        state: 'skipped',
        durationMs: null,
        detail: 'The shell is not an absolute path to a file on this computer.',
      });
      continue;
    }
    const markers = captureMarkers(randomBytes(8).toString('hex'));
    const args = captureArguments(kind, markers, {
      loadProfile: request.loadProfile,
      folder: request.folder,
    });
    const options = {
      env: { ...request.start, ...CAPTURE_NEUTRALIZERS },
      cwd: request.folder ?? (isDirectory(home) ? home : '/'),
      timeoutMs: CAPTURE_TIMEOUT_MS,
    };
    const readStarted = performance.now();
    let result = await run(candidate.shell, args, options);
    if (
      result.state === 'timed-out' &&
      !slowRetryUsed &&
      isSystemStarting(request.systemUptime)
    ) {
      slowRetryUsed = true;
      attempts.push(attemptOf(candidate.shell, result, null));
      result = await run(candidate.shell, args, {
        ...options,
        timeoutMs: SLOW_CAPTURE_TIMEOUT_MS,
      });
    }
    const parsed =
      result.state === 'exited'
        ? parseCaptureOutput(kind, result.stdout, markers)
        : null;
    const startedAgent = parsed
      ? await stopProfileAgent(
          parsed.variables,
          request.start,
          performance.now() - readStarted,
        )
      : false;
    attempts.push(attemptOf(candidate.shell, result, parsed));
    if (parsed && Object.keys(parsed.variables).length > 0)
      return {
        capture: {
          shell: candidate.shell,
          kind,
          origin: candidate.origin,
          parsed,
          durationMs: result.durationMs,
          startedAgent,
        },
        attempts,
        launchctlPath: null,
      };
  }
  let launchctlPath: string | null = null;
  if (request.platform === 'darwin') {
    const started = performance.now();
    launchctlPath = await (request.readLaunchctlPath ?? readLaunchctlPath)();
    attempts.push({
      step: 'launchd',
      program: LAUNCHD_PATH_QUERY.command,
      state: launchctlPath ? 'resolved' : 'failed',
      durationMs: Math.round(performance.now() - started),
      detail: launchctlPath ? null : 'launchd reported no PATH.',
    });
  }
  return { capture: null, attempts, launchctlPath };
};

const isDirectory = (path: string) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

const attemptOf = (
  shell: string,
  result: RawProcessResult,
  parsed: ParsedCapture | null,
): EnvironmentAttempt => ({
  step: 'login-shell',
  program: shell,
  state:
    result.state === 'timed-out'
      ? 'timed-out'
      : parsed && Object.keys(parsed.variables).length > 0
        ? 'resolved'
        : 'failed',
  durationMs: result.durationMs,
  detail:
    result.state === 'timed-out'
      ? `The shell did not answer within ${Math.round(result.durationMs / 1000)} seconds.`
      : result.state === 'failed'
        ? 'The shell could not be started.'
        : parsed
          ? null
          : result.code === 0
            ? 'The shell did not report its environment.'
            : `The shell exited with code ${result.code ?? 'unknown'} before reporting its environment.`,
});

export const readLaunchctlPath = async (): Promise<string | null> => {
  const result = await runCaptureProcess(
    LAUNCHD_PATH_QUERY.command,
    LAUNCHD_PATH_QUERY.args,
    {
    env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin' },
    cwd: '/',
    timeoutMs: 2000,
  });
  const path = result.state === 'exited' ? result.stdout.trim() : '';
  return path || null;
};
