import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  restrictionDefinitions,
  restrictionsLockFile,
  restrictionValuesSchema,
  type RestrictionKey,
  type RestrictionValues,
} from '@nesvo/contracts';
import { z } from 'zod';

const savedSchema = z.strictObject({
  values: restrictionValuesSchema,
  revisions: z.record(z.string(), z.number().int().nonnegative()),
});
const savedFile = 'restrictions.json';

export function readRestrictionsFile(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

function readSaved(directory: string) {
  return savedSchema.parse(
    readRestrictionsFile(join(directory, savedFile)) ?? {
      values: {},
      revisions: {},
    },
  );
}

export function readRestrictions(directory: string) {
  const pins = restrictionValuesSchema.parse(
    readRestrictionsFile(join(directory, restrictionsLockFile)) ?? {},
  );
  const defaults = Object.fromEntries(
    Object.entries(restrictionDefinitions).map(([key, entry]) => [
      key,
      entry.default,
    ]),
  );
  return {
    pins,
    values: restrictionValuesSchema.parse({
      ...defaults,
      ...readSaved(directory).values,
      ...pins,
    }),
  };
}

export function readRestriction<Key extends RestrictionKey>(
  directory: string,
  key: Key,
): NonNullable<RestrictionValues[Key]> {
  return readRestrictions(directory).values[key]!;
}

export function restrictionRevision(directory: string, key: RestrictionKey) {
  return readSaved(directory).revisions[key] ?? 0;
}

export function writeRestriction(
  directory: string,
  key: RestrictionKey,
  value: boolean | 'full' | 'generic',
) {
  const current = readSaved(directory);
  const data = savedSchema.parse({
    values: { ...current.values, [key]: value },
    revisions: {
      ...current.revisions,
      [key]: (current.revisions[key] ?? 0) + 1,
    },
  });
  const temporary = join(directory, randomUUID() + '.restrictions.tmp');
  writeFileSync(temporary, JSON.stringify(data) + '\n', {
    mode: 0o600,
    flag: 'wx',
    flush: true,
  });
  try {
    renameSync(temporary, join(directory, savedFile));
  } finally {
    rmSync(temporary, { force: true });
  }
}
