import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { migrateRestrictions } from '../../../host/src/restrictions-migration';
import { terminalEnvironment } from '@nesvo/host/terminal-environment';

const windowsJoin =
  /^[ \t]*(?:AzureAdJoined|DomainJoined)[ \t]*:[ \t]*YES[ \t]*\r?$/im;
const macEnrollment =
  /^[ \t]*MDM enrollment[ \t]*:[ \t]*Yes(?:[ \t]*\([^\r\n]*\))?[ \t]*\r?$/im;

export function isManagedDevice(platform: NodeJS.Platform, status: string) {
  if (platform === 'win32') return windowsJoin.test(status);
  if (platform === 'darwin') return macEnrollment.test(status);
  return false;
}

function detectManagedDevice(): Promise<boolean> {
  if (
    process.env.NESVO_TEST_MODE === '1' ||
    process.env.NESVO_SMOKE_TEST === '1'
  )
    return Promise.resolve(false);
  const platform = process.platform;
  const root = process.env.SystemRoot;
  const command =
    platform === 'win32' && root
      ? { file: join(root, 'System32', 'dsregcmd.exe'), args: ['/status'] }
      : platform === 'darwin'
        ? { file: '/usr/bin/profiles', args: ['status', '-type', 'enrollment'] }
        : null;
  if (!command) return Promise.resolve(false);
  return new Promise(resolve => {
    execFile(
      command.file,
      command.args,
      {
        timeout: 3000,
        maxBuffer: 128 * 1024,
        windowsHide: true,
        env: {
          ...terminalEnvironment.pick(['PATH', 'SystemRoot', 'HOME']),
          LC_ALL: 'C',
        },
      },
      (error, stdout) => resolve(!error && isManagedDevice(platform, stdout)),
    );
  });
}

export const migrateDesktopRestrictions = (directory: string) =>
  migrateRestrictions(directory, () =>
    existsSync(join(directory, 'host', 'nesvo.sqlite'))
      ? detectManagedDevice()
      : Promise.resolve(false),
  );
