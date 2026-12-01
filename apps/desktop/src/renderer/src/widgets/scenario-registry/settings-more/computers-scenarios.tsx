import type { Computer, DesktopApi } from '@nesvo/contracts';
import type { SettingsAuthorityReview } from '@/features/configuration/authority-review';
import { ManageComputers } from '@/features/manage-computers';
import type { Scenario, ScenarioContext } from '../scenario';
import { fixtureId } from '../fixtures/fixture-id';
import {
  localComputer,
  secondSshComputer,
  sshComputer,
} from '../fixtures/computers';
import { stubConfigurationApi } from '../fixtures/stub-api';
import { typeInto, waitFor } from '../scenario-play';
import { SettingsHarness } from './settings-harness';
import {
  clickButton,
  clickLabel,
  settingsApi,
  waitForText,
} from './settings-play';

const pending = () => new Promise<never>(() => undefined);
const GRANT_CHANGED = 'The proposing device grant changed after this proposal.';

type ComputersOptions = {
  computers?: Computer[];
  restricted?: boolean;
  overrides?: Partial<DesktopApi>;
  completeReview?: DesktopApi['configuration']['completeReview'];
  review?: Extract<SettingsAuthorityReview, { kind: 'computers' }>;
  folders?: Record<string, string | null>;
};

const connectedSsh = (context: ScenarioContext) =>
  sshComputer({ lastSyncedAt: context.clock.minutesAgo(4) });

const computersPage = (
  context: ScenarioContext,
  {
    computers = [localComputer(), connectedSsh(context)],
    restricted = false,
    overrides = {},
    completeReview = pending,
    review,
    folders = {},
  }: ComputersOptions = {},
) => {
  const api = settingsApi({
    configuration: stubConfigurationApi({
      profile: async () => ({ experimentalFeatures: { mode: 'all' } }),
      completeReview,
    }),
    restrictions: async () => ({
      values: { 'remote-computers-allowed': !restricted },
      pins: {},
    }),
    chooseDirectory: pending,
    addComputer: pending,
    connectComputer: pending,
    disconnectComputer: pending,
    removeComputer: pending,
    ...overrides,
  });
  return (
    <SettingsHarness label="Computers" api={api}>
      <ManageComputers
        computers={computers}
        defaultFolders={{
          folders,
          supported: () => true,
          save: pending,
        }}
        api={api}
        review={review}
      />
    </SettingsHarness>
  );
};

const fillComputer = async () => {
  const fields = [
    ['computer-name', 'staging-vps'],
    ['computer-hostname', 'staging.internal'],
    ['computer-username', 'nesvo'],
    ['computer-entryPath', '/opt/nesvo/host/index.mjs'],
    ['computer-runtimeDirectory', '/home/nesvo/.nesvo'],
  ] as const;
  for (const [id, value] of fields)
    typeInto(await waitFor(() => document.getElementById(id)), value);
};

const submitComputer = async () => {
  await fillComputer();
  document
    .querySelector<HTMLFormElement>('[role="dialog"] form')
    ?.requestSubmit();
};

const openAddComputer = async () => {
  await waitForText('build-vps');
  await clickButton('Add computer');
};

export const computersScenarios: Scenario[] = [
  {
    id: 'ST-394',
    name: 'Computers: remote computers restricted',
    width: 'chat',
    render: context =>
      computersPage(context, {
        restricted: true,
        computers: [localComputer()],
      }),
  },
  {
    id: 'ST-395',
    name: 'Computers: SSH computer with Disconnect and Remove',
    width: 'chat',
    render: context => computersPage(context),
  },
  {
    id: 'ST-396',
    name: 'Computers: default session folder',
    width: 'chat',
    render: context =>
      computersPage(context, {
        computers: [localComputer()],
        folders: { local: 'C:/Users/dev/projects' },
      }),
    play: async () => {
      await waitForText('Studio Mac');
      await clickButton('Default session folder');
    },
  },
  {
    id: 'ST-397',
    name: 'Computers: connection diagnostics and details',
    width: 'chat',
    height: 1100,
    render: context =>
      computersPage(context, {
        computers: [
          connectedSsh(context),
          secondSshComputer({
            status: 'error',
            error: 'Host key verification failed.',
            lastSyncedAt: context.clock.daysAgo(2),
          }),
        ],
      }),
    play: async () => {
      await waitForText('build-vps');
      await clickLabel('Connection details for build-vps');
      await clickLabel(
        'Connection diagnostics for gpu-runner-eu-west-with-a-very-long-machine-name',
      );
    },
  },
  {
    id: 'ST-398',
    name: 'Add SSH computer: advanced options',
    width: 'chat',
    overlay: true,
    render: context => computersPage(context),
    play: async () => {
      await openAddComputer();
      await clickButton('Advanced SSH options');
    },
  },
  {
    id: 'ST-399',
    name: 'Add SSH computer: waiting on the connection attempt',
    width: 'chat',
    overlay: true,
    render: context =>
      computersPage(context, {
        overrides: {
          addComputer: async input =>
            sshComputer({
              id: fixtureId(9001, 7),
              name: input.name,
              status: 'connecting',
            }),
        },
      }),
    play: async () => {
      await openAddComputer();
      await submitComputer();
    },
  },
  {
    id: 'ST-400',
    name: 'Add SSH computer: re-review after the device grant changed',
    width: 'chat',
    overlay: true,
    render: context =>
      computersPage(context, {
        review: {
          kind: 'computers',
          name: 'staging-vps',
          hostId: 'local',
          review: {
            id: fixtureId(3901, 1),
            revision: 1,
            actionId: fixtureId(3901, 2),
            reviewRevocation: false,
          },
        },
        completeReview: async () => {
          throw new Error(GRANT_CHANGED);
        },
      }),
    play: submitComputer,
  },
  {
    id: 'ST-401',
    name: 'Add SSH computer: connection error',
    width: 'chat',
    overlay: true,
    render: context =>
      computersPage(context, {
        overrides: {
          addComputer: () =>
            Promise.reject(
              new Error(
                'Host key verification failed. Verify staging.internal in your terminal first.',
              ),
            ),
        },
      }),
    play: async () => {
      await openAddComputer();
      await submitComputer();
    },
  },
  {
    id: 'ST-402',
    name: 'Computers: remove computer confirmation',
    width: 'chat',
    overlay: true,
    render: context => computersPage(context),
    play: async () => {
      await waitForText('build-vps');
      await clickLabel('Remove computer: build-vps');
    },
  },
  {
    id: 'ST-403',
    name: 'Computers: action error',
    width: 'chat',
    render: context =>
      computersPage(context, {
        computers: [localComputer(), sshComputer({ status: 'disconnected' })],
        overrides: {
          connectComputer: () =>
            Promise.reject(
              new Error('build-vps.internal refused the SSH connection.'),
            ),
        },
      }),
    play: async () => {
      await waitForText('build-vps');
      await clickButton('Connect');
    },
  },
];
