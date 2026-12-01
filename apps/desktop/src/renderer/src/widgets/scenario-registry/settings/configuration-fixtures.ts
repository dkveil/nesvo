import {
  configurationResultSchema,
  type ConfigurationResult,
  type ConfigurationTarget,
  type ConfigurationValue,
} from '@nesvo/contracts';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { settingsId } from './settings-fixtures';

export const configurationRead = (
  target: ConfigurationTarget,
  value: ConfigurationValue | null,
): ConfigurationResult =>
  configurationResultSchema.parse({
    ok: true,
    kind: 'read',
    target: {
      target,
      version: { type: 'revision', revision: 3 },
      value,
      withheld: false,
      operations: ['update'],
    },
  });

export const diskSpaceRead = (gb: number) =>
  configurationRead(
    { area: 'settings', key: 'minimum-free-space' },
    { kind: 'minimum-free-space', value: gb },
  );

export const toolPathRead = (directories: string[]) =>
  configurationRead(
    { area: 'settings', key: 'tool-path' },
    { kind: 'tool-path', value: directories },
  );

export const configurationFailure = (message: string): ConfigurationResult =>
  configurationResultSchema.parse({
    ok: false,
    code: 'unavailable',
    message,
    issues: [],
  });

export const authoritySubmission = (
  clock: FixtureClock,
  target: ConfigurationTarget,
  diff: string,
): ConfigurationResult =>
  configurationResultSchema.parse({
    ok: true,
    kind: 'submission',
    receipt: {
      id: settingsId(31),
      revision: 1,
      status: 'pending',
      resultingVersion: null,
    },
    change: {
      id: settingsId(31),
      revision: 1,
      target,
      operation: 'update',
      baseVersion: { type: 'revision', revision: 3 },
      resultingVersion: null,
      source: { kind: 'owner' },
      status: 'pending',
      classification: 'authority',
      diff: { text: diff, truncated: false },
      createdAt: clock.minutesAgo(1),
      updatedAt: clock.minutesAgo(1),
      decidedBy: null,
    },
  });
