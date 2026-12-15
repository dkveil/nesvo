import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { accessSync, constants, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';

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

export const terminate = async (
  child: ChildProcessWithoutNullStreams,
  graceMs = 1500,
) => {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise<void>(resolve =>
    child.once('close', () => resolve()),
  );
  signalTree(child, 'SIGTERM');
  const timer = setTimeout(() => signalTree(child, 'SIGKILL'), graceMs);
  await exited;
  clearTimeout(timer);
};
