import { statfs } from 'node:fs/promises';
import { tmpdir } from 'node:os';

export async function diskSpaceHold(
  data: string,
  workspace?: string | null,
): Promise<string | null> {
  const setting = process.env.NESVO_MIN_FREE_MIB;
  if (!setting || setting === '0') return null;
  const minimum = Number(setting);
  if (!/^\d+$/.test(setting) || !Number.isSafeInteger(minimum))
    return 'Set NESVO_MIN_FREE_MIB to a nonnegative integer.';
  const roots = new Map<string, string>();
  for (const [label, path] of [
    ['host data', data],
    ['temporary files', tmpdir()],
    ['workspace', workspace],
  ] as const) {
    if (path && !roots.has(path)) roots.set(path, label);
  }
  for (const [path, label] of roots) {
    try {
      const { bavail, bsize } = await statfs(path, { bigint: true });
      const free = (bavail * bsize) / 1048576n;
      if (free < BigInt(minimum))
        return `Low disk space for ${label}: ${free} MiB free, ${minimum} MiB required (${BigInt(minimum) - free} MiB short).`;
    } catch {
      return `Free disk space for ${label} could not be verified.`;
    }
  }
  return null;
}
