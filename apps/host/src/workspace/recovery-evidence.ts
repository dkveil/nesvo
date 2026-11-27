import type { SessionInterruption } from '@nesvo/contracts';
import { createHash } from 'node:crypto';
import { realpath, stat } from 'node:fs/promises';
import { runOwnedProcess } from '../workflows/steps/process';

type Evidence = NonNullable<SessionInterruption['workspace']>;

export async function recoveryWorkspace(
  directory: string,
  signal: AbortSignal,
): Promise<Evidence | null> {
  try {
    const cwd = await realpath(directory);
    const info = await stat(cwd, { bigint: true });
    if (!info.isDirectory() || !info.ino) return null;
    const ref = async (name: string) => {
      const value = await runOwnedProcess({
        command: 'git',
        args: ['--no-optional-locks', 'rev-parse', '--verify', name],
        cwd,
        signal,
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          GIT_TERMINAL_PROMPT: '0',
        },
        maxOutputBytes: 1024,
        timeoutMs: 3000,
      });
      if (
        value.timedOut ||
        value.signal ||
        (value.code !== 0 && value.code !== 128)
      )
        throw new Error('Git ref could not be read.');
      const sha = value.stdout.trim();
      return /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(sha) ? sha : null;
    };
    const [head, upstream] = await Promise.all([
      ref('HEAD'),
      ref('@{upstream}'),
    ]);
    return {
      identity: createHash('sha256')
        .update([cwd, info.dev, info.ino].join('\n'))
        .digest('hex'),
      head,
      upstream,
    };
  } catch {
    return null;
  }
}

export function sameRecoveryWorkspace(
  a?: Evidence | null,
  b?: Evidence | null,
): boolean {
  return (
    !!a &&
    !!b &&
    a.identity === b.identity &&
    a.head === b.head &&
    a.upstream === b.upstream
  );
}
