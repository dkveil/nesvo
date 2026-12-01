import {
  externalInboxDeviceSchema,
  inboxCliInstallationSchema,
} from '@nesvo/contracts';
import type { ScenarioContext } from '../scenario';
import { settingsIds } from './settings-fixtures';

export const deviceIds = settingsIds(4);

export const devices = (context: ScenarioContext) => [
  externalInboxDeviceSchema.parse({
    id: deviceIds(),
    name: 'Release runner',
    createdAt: context.clock.daysAgo(9),
  }),
  externalInboxDeviceSchema.parse({
    id: deviceIds(),
    name: 'Grafana alerts',
    createdAt: context.clock.daysAgo(2),
  }),
];

export const cliInstallation = inboxCliInstallationSchema.parse({
  runtimePath: '/Applications/Nesvo.app/Contents/MacOS/Nesvo',
  entryPath: '/Applications/Nesvo.app/Contents/Resources/inbox-cli/nesvo.mjs',
  addToPathCommand:
    'export PATH="/Applications/Nesvo.app/Contents/Resources/inbox-cli/bin:$PATH"',
});
