import { statfs } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import {
  DEFAULT_MINIMUM_FREE_GB,
  minimumFreeGbSchema,
  type ConfigurationValue,
} from '@nesvo/contracts';
import { z } from 'zod';
import {
  ConfigurationRefusal,
  revisionedSlot,
} from '../workflows/configuration-changes';

const settingKey = 'minimum-free-space';
const storedSetting = z
  .strictObject({
    gb: minimumFreeGbSchema,
    revision: z.number().int().nonnegative(),
  })
  .catch({ gb: DEFAULT_MINIMUM_FREE_GB, revision: 0 });

export class DiskSpaceSetting {
  constructor(private readonly database: DatabaseSync) {}

  private read() {
    const row = this.database
      .prepare('SELECT value FROM metadata WHERE key = ?')
      .get(settingKey);
    try {
      return storedSetting.parse(JSON.parse(String(row?.value ?? 'null')));
    } catch {
      return storedSetting.parse(null);
    }
  }

  minimumGb() {
    return this.read().gb;
  }

  configuration() {
    const validate = (value: ConfigurationValue) => {
      if (value.kind !== 'minimum-free-space')
        throw new ConfigurationRefusal(
          'invalid-request',
          'Enter a minimum free space in GB.',
        );
      return value;
    };
    return revisionedSlot(
      settingKey,
      () => {
        const { gb, revision } = this.read();
        return { value: { kind: 'minimum-free-space', value: gb }, revision };
      },
      value =>
        this.database
          .prepare(
            'INSERT INTO metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          )
          .run(
            settingKey,
            JSON.stringify({
              gb: validate(value).value,
              revision: this.read().revision + 1,
            }),
          ),
      () => 'review',
      validate,
    );
  }
}

export async function availableDiskMiB(path: string) {
  const { bavail, bsize } = await statfs(path, { bigint: true });
  return Number((bavail * bsize) / 1048576n);
}

async function workspaceDiskMiB(path: string): Promise<number> {
  try {
    return await availableDiskMiB(path);
  } catch (error) {
    const parent = dirname(path);
    if (
      !(error instanceof Error && 'code' in error && error.code === 'ENOENT') ||
      parent === path
    )
      throw error;
    return workspaceDiskMiB(parent);
  }
}

export async function waitForDiskSpace(
  data: string,
  workspace: string | null | undefined,
  deadline: number,
  signal: AbortSignal,
  report: (detail: string) => void,
  minimumGb: () => number = () => DEFAULT_MINIMUM_FREE_GB,
): Promise<string | null> {
  let reported = false;
  for (;;) {
    signal.throwIfAborted();
    const hold = await diskSpaceHold(data, workspace, minimumGb());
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
  minimumGb = DEFAULT_MINIMUM_FREE_GB,
): Promise<string | null> {
  if (minimumGb === 0) return null;
  const minimum = Math.ceil((minimumGb * 1_000_000_000) / 1_048_576);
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
      const free = await (label === 'workspace'
        ? workspaceDiskMiB(path)
        : availableDiskMiB(path));
      if (free < minimum)
        return `Low disk space for ${label}: ${free} MiB free, ${minimum} MiB required (${minimum - free} MiB short).`;
    } catch {
      return `Free disk space for ${label} could not be verified.`;
    }
  }
  return null;
}
