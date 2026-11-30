import type { SessionInterruption } from '@nesvo/contracts';
import { createHash } from 'node:crypto';
import { realpath, stat } from 'node:fs/promises';
import { runOwnedProcess } from '../workflows/steps/process';
import { terminalEnvironment } from '../environment/source';

type Evidence = NonNullable<SessionInterruption['workspace']>;

export type WritableRecoveryWorkspace = Evidence & {
  branch: string | null;
  dirty: boolean | null;
};

export async function recoveryWorkspace(
  directory: string,
  signal: AbortSignal,
  writable = false,
): Promise<(Evidence & Partial<WritableRecoveryWorkspace>) | null> {
  try {
    const cwd = await realpath(directory);
    const info = await stat(cwd, { bigint: true });
    if (!info.isDirectory() || !info.ino) return null;
    const git = (args: string[]) =>
      runOwnedProcess({
        command: 'git',
        args: ['--no-optional-locks', ...args],
        cwd,
        signal,
        env: {
          ...terminalEnvironment.pick(['PATH', 'SystemRoot']),
          GIT_TERMINAL_PROMPT: '0',
        },
        maxOutputBytes: 1024,
        timeoutMs: 3000,
      });
    const ref = async (name: string) => {
      const value = await git(['rev-parse', '--verify', name]);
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
    const identity = {
      identity: createHash('sha256')
        .update([cwd, info.dev, info.ino].join('\n'))
        .digest('hex'),
      head,
      upstream,
    };
    if (!writable) return identity;
    const [branch, status] = await Promise.all([
      git(['symbolic-ref', '--quiet', '--short', 'HEAD']),
      git([
        '-c',
        'core.fsmonitor=false',
        'status',
        '--porcelain=v1',
        '--untracked-files=normal',
        '--ignore-submodules=none',
      ]),
    ]);
    return {
      ...identity,
      branch:
        branch.code === 0 && Buffer.byteLength(branch.stdout) < 1024
          ? branch.stdout.trim()
          : null,
      dirty: status.code === 0 ? !!status.stdout : null,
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
