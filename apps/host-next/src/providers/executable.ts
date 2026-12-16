import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { accessSync, constants, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';

const TASKKILL_TIMEOUT_MS = 4000;

export type Executable = { command: string; prefix: string[] };

const SCRIPT = /\.(mjs|cjs|js)$/;

const usable = (path: string) => {
  try {
    if (!statSync(path).isFile()) return false;
    accessSync(path, SCRIPT.test(path) ? constants.R_OK : constants.X_OK);
    return true;
  } catch {
    return false;
  }
};

export const resolveExecutable = (
  name: string,
  override: string | undefined,
  environment: NodeJS.ProcessEnv,
): Executable | null => {
  const configured = override?.trim();
  const candidates = configured
    ? [configured]
    : [
        ...(environment.PATH ?? '')
          .split(delimiter)
          .map(entry => entry.replace(/^"|"$/g, ''))
          .filter(entry => isAbsolute(entry))
          .map(entry =>
            join(entry, process.platform === 'win32' ? `${name}.exe` : name),
          ),
        join(environment.HOME ?? homedir(), '.local', 'bin', name),
      ];
  for (const candidate of candidates) {
    if (!isAbsolute(candidate) || !usable(candidate)) continue;
    const resolved = realpathSync(candidate);
    return SCRIPT.test(resolved)
      ? { command: process.execPath, prefix: [resolved] }
      : { command: resolved, prefix: [] };
  }
  return null;
};

export const spawnProvider = (
  executable: Executable,
  args: string[],
  options: { cwd: string; environment: NodeJS.ProcessEnv },
): ChildProcessWithoutNullStreams => {
  const environment = { ...options.environment };
  if (executable.prefix.length) environment.ELECTRON_RUN_AS_NODE = '1';
  return spawn(executable.command, [...executable.prefix, ...args], {
    cwd: options.cwd,
    env: environment,
    shell: false,
    detached: process.platform !== 'win32',
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
};

const signalTree = (
  child: ChildProcessWithoutNullStreams,
  signal: NodeJS.Signals,
) => {
  if (child.pid === undefined) return;
  try {
    if (process.platform === 'win32') child.kill(signal);
    else process.kill(-child.pid, signal);
  } catch {
    child.kill(signal);
  }
};

const taskkill = (pid: number) =>
  new Promise<void>(resolve => {
    const killer = spawn(
      join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe'),
      ['/PID', String(pid), '/T', '/F'],
      { shell: false, windowsHide: true, stdio: 'ignore' },
    );
    const timer = setTimeout(() => {
      killer.kill();
      resolve();
    }, TASKKILL_TIMEOUT_MS);
    const finish = () => {
      clearTimeout(timer);
      resolve();
    };
    killer.once('error', finish);
    killer.once('close', finish);
  });

export const terminate = async (
  child: ChildProcessWithoutNullStreams,
  graceMs = 1500,
) => {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise<void>(resolve =>
    child.once('close', () => resolve()),
  );
  if (process.platform === 'win32' && child.pid !== undefined) {
    await taskkill(child.pid);
    if (child.exitCode === null && child.signalCode === null)
      child.kill('SIGKILL');
    await exited;
    return;
  }
  signalTree(child, 'SIGTERM');
  const timer = setTimeout(() => signalTree(child, 'SIGKILL'), graceMs);
  await exited;
  clearTimeout(timer);
};
