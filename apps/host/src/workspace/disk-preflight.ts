import { statfs } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

export async function availableDiskMiB(path: string) {
  const { bavail, bsize } = await statfs(path, { bigint: true });
  return Number((bavail * bsize) / 1048576n);
}

export async function waitForDiskSpace(
  data: string,
  workspace: string | null | undefined,
  deadline: number,
  signal: AbortSignal,
  report: (detail: string) => void,
): Promise<string | null> {
  let reported = false;
  for (;;) {
    signal.throwIfAborted();
    const hold = await diskSpaceHold(data, workspace);
    if (!hold) return null;
    if (!reported) {
      report(hold);
      reported = true;
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0 || !Number.isFinite(remaining)) return hold;
    await delay(Math.min(5000, remaining), undefined, { signal });
  }
}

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
      const free = await availableDiskMiB(path);
      if (free < minimum)
        return `Low disk space for ${label}: ${free} MiB free, ${minimum} MiB required (${minimum - free} MiB short).`;
    } catch {
      return `Free disk space for ${label} could not be verified.`;
    }
  }
  return null;
}
