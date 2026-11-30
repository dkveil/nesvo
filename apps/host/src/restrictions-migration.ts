import { existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { restrictionsLockFile, type RestrictionValues } from '@nesvo/contracts';

export async function migrateRestrictions(
  directory: string,
  detect?: () => Promise<boolean>,
  environment = process.env,
) {
  const marker = join(directory, 'restrictions-migrated');
  if (existsSync(marker)) return;
  const path = join(directory, restrictionsLockFile);
  if (!existsSync(path)) {
    const legacyPolicy = join(directory, 'work-laptop-policy');
    const preference = join(directory, 'work-laptop-mode');
    const saved = lstatSync(preference, { throwIfNoEntry: false });
    const enabled =
      environment.NESVO_WORK_LAPTOP_MODE === '1' ||
      existsSync(legacyPolicy) ||
      (saved
        ? !saved.isFile() || readFileSync(preference, 'utf8').trim() !== 'off'
        : await detect?.());
    const pins: RestrictionValues = {};
    if (enabled) {
      pins['phone-access-allowed'] = false;
      pins['remote-computers-allowed'] = false;
      pins['notification-content'] = 'generic';
      pins['verify-branch-leases'] = true;
      pins['require-template-limits'] = true;
      if (environment.NESVO_WORK_LAPTOP_DENY_AUTO === '1')
        pins['auto-mode-available'] = false;
      pins['full-permission-mode-available'] = false;
    }
    if (Object.keys(pins).length)
      writeFileSync(path, JSON.stringify(pins, null, 2) + '\n', {
        mode: 0o600,
        flag: 'wx',
        flush: true,
      });
  }
  writeFileSync(marker, '', { mode: 0o600, flag: 'a' });
}
