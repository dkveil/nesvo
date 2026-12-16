import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { HostRequestError } from '@nesvo/contracts-next';

const SWITCH_KEY = 'settings.fullAccessEpoch';

export const FULL_ACCESS_DISABLED =
  'Full access is turned off on this computer. Allow Full access first.';
export const FULL_ACCESS_UNCONFIRMED =
  'Confirm Full access for this session first.';

export type FullAccess = ReturnType<typeof createFullAccess>;

export const createFullAccess = (database: DatabaseSync) => {
  const epoch = (): string | null => {
    const row = database
      .prepare('SELECT value FROM metadata WHERE key = ?')
      .get(SWITCH_KEY);
    return typeof row?.value === 'string' && row.value ? row.value : null;
  };
  return {
    epoch,
    enabled: () => epoch() !== null,
    setEnabled: (enabled: boolean) => {
      if (enabled && epoch()) return;
      database
        .prepare(
          'INSERT INTO metadata (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
        )
        .run(SWITCH_KEY, enabled ? randomUUID() : '');
    },
    grant: (currentGrant: string | null, confirm: boolean) => {
      const current = epoch();
      if (!current)
        throw new HostRequestError('full_access_locked', FULL_ACCESS_DISABLED);
      if (currentGrant === current || confirm) return current;
      throw new HostRequestError('full_access_locked', FULL_ACCESS_UNCONFIRMED);
    },
    isGranted: (currentGrant: string | null) =>
      currentGrant !== null && currentGrant === epoch(),
  };
};
