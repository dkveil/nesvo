import { createInterface } from 'node:readline';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { Executable } from './executable.ts';
import { spawnProvider, terminate } from './executable.ts';

export const MAX_LINE_BYTES = 1024 * 1024;

export type ProbeResult = {
  code: number | null;
  stdout: string;
  stderr: string;
};

export const probe = (
  executable: Executable,
  args: string[],
  environment: NodeJS.ProcessEnv,
  cwd: string,
  timeoutMs = 5000,
): Promise<ProbeResult> =>
  new Promise((resolve, reject) => {
    const child = spawnProvider(executable, args, { cwd, environment });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      void terminate(child, 200);
      reject(
        new Error(`The command did not finish within ${timeoutMs / 1000} s.`),
      );
    }, timeoutMs);
    child.stdin.end();
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      if (stdout.length < MAX_LINE_BYTES) stdout += chunk;
    });
    child.stderr.on('data', (chunk: string) => {
      if (stderr.length < 16_384) stderr += chunk;
    });
    child.once('error', error => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('close', code => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });

export const readJsonLines = (
  child: ChildProcessWithoutNullStreams,
  onMessage: (message: unknown) => void,
  onInvalid: (reason: string) => void,
) => {
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  lines.on('line', line => {
    if (!line.trim()) return;
    if (Buffer.byteLength(line) > MAX_LINE_BYTES)
      return onInvalid('The provider sent a line that is too long.');
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      return onInvalid('The provider sent output that is not JSON.');
    }
    onMessage(parsed);
  });
  return lines;
};

export const captureStderr = (child: ChildProcessWithoutNullStreams) => {
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk: string) => {
    stderr = `${stderr}${chunk}`.slice(-16_384);
  });
  return () => stderr;
};

export const VERSION_PATTERN = /\b\d+\.\d+\.\d+(?:[-+][\w.-]+)?\b/;
