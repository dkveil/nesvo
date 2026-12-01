import {
  trackedRepositoryListSchema,
  trackedRepositorySuggestionListSchema,
  type Computer,
  type DesktopApi,
} from '@nesvo/contracts';
import { TrackedRepositoriesSettings } from '@/widgets/tracked-repositories-settings';
import type { Scenario, ScenarioContext } from '../scenario';
import { ALL_CAPABILITIES, localComputer } from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import {
  PROJECT_DIRECTORY,
  SECOND_PROJECT_DIRECTORY,
} from '../fixtures/sessions';
import { typeInto, waitFor } from '../scenario-play';
import { SettingsHarness } from './settings-harness';
import { clickButton, settingsApi, waitForText } from './settings-play';

const pending = () => new Promise<never>(() => undefined);

const repositories = (context: ScenarioContext) =>
  trackedRepositoryListSchema.parse([
    {
      id: fixtureId(3701, 1),
      repository: 'acme/atlas-web',
      directory: PROJECT_DIRECTORY,
      addedAt: context.clock.daysAgo(20),
    },
    {
      id: fixtureId(3701, 2),
      repository: 'acme/billing-service',
      directory: SECOND_PROJECT_DIRECTORY,
      addedAt: context.clock.daysAgo(8),
    },
    {
      id: fixtureId(3701, 3),
      repository: 'acme/design-tokens',
      directory: null,
      addedAt: context.clock.daysAgo(2),
    },
  ]);

const suggestions = trackedRepositorySuggestionListSchema.parse([
  {
    repository: 'acme/mobile-app',
    directory: 'C:/Users/dev/projects/mobile-app',
    source: 'session-folder',
  },
  { repository: 'acme/infra', directory: null, source: 'pull-request' },
]);

type TrackedOptions = {
  host: number;
  computer?: Computer;
  overrides?: Partial<DesktopApi>;
};

const hostComputer = (host: number, overrides: Partial<Computer> = {}) =>
  localComputer({ id: fixtureId(3700, host), ...overrides });

const tracked = ({ host, computer, overrides = {} }: TrackedOptions) => {
  const api = settingsApi({
    listTrackedRepositories: pending,
    addTrackedRepository: pending,
    removeTrackedRepository: pending,
    reorderTrackedRepositories: pending,
    suggestTrackedRepositories: async () => [],
    listTrackedPullRequests: pending,
    ...overrides,
  });
  return (
    <SettingsHarness label="Repositories" api={api}>
      <TrackedRepositoriesSettings
        computer={computer ?? hostComputer(host)}
        api={api}
      />
    </SettingsHarness>
  );
};

const listed = (
  context: ScenarioContext,
  host: number,
  overrides: Partial<DesktopApi> = {},
) =>
  tracked({
    host,
    overrides: {
      listTrackedRepositories: async () => repositories(context),
      ...overrides,
    },
  });

const openDialog = async () => {
  await waitForText('acme/atlas-web');
  await clickButton('Add repository');
};

export const trackedRepositoriesScenarios: Scenario[] = [
  {
    id: 'ST-363',
    name: 'Tracked repositories: host too old',
    width: 'chat',
    render: () =>
      tracked({
        host: 1,
        computer: hostComputer(1, {
          capabilities: ALL_CAPABILITIES.filter(
            item => item !== 'tracked-repositories',
          ),
        }),
      }),
  },
  {
    id: 'ST-364',
    name: 'Tracked repositories: loading',
    width: 'chat',
    render: () => tracked({ host: 2 }),
  },
  {
    id: 'ST-365',
    name: 'Tracked repositories: none',
    width: 'chat',
    render: () =>
      tracked({
        host: 3,
        overrides: { listTrackedRepositories: async () => [] },
      }),
  },
  {
    id: 'ST-366',
    name: 'Tracked repositories: list with local checkouts',
    width: 'chat',
    render: context => listed(context, 4),
  },
  {
    id: 'ST-367',
    name: 'Tracked repositories: repository without a local checkout',
    width: 'chat',
    render: context =>
      tracked({
        host: 5,
        overrides: {
          listTrackedRepositories: async () =>
            repositories(context).filter(item => !item.directory),
        },
      }),
  },
  {
    id: 'ST-368',
    name: 'Tracked repositories: load error',
    width: 'chat',
    render: () =>
      tracked({
        host: 6,
        overrides: {
          listTrackedRepositories: () =>
            Promise.reject(
              new Error('GitHub CLI is not signed in on this computer.'),
            ),
        },
      }),
  },
  {
    id: 'ST-369',
    name: 'Track a repository dialog',
    width: 'chat',
    overlay: true,
    render: context => listed(context, 7),
    play: openDialog,
  },
  {
    id: 'ST-370',
    name: 'Track a repository: suggestions loading',
    width: 'chat',
    overlay: true,
    render: context =>
      listed(context, 8, { suggestTrackedRepositories: pending }),
    play: openDialog,
  },
  {
    id: 'ST-371',
    name: 'Track a repository: session folder and recent pull request suggestions',
    width: 'chat',
    overlay: true,
    render: context =>
      listed(context, 9, {
        suggestTrackedRepositories: async () => suggestions,
      }),
    play: openDialog,
  },
  {
    id: 'ST-372',
    name: 'Track a repository: invalid name',
    width: 'chat',
    overlay: true,
    render: context => listed(context, 10),
    play: async () => {
      await openDialog();
      typeInto(
        await waitFor(() => document.getElementById('track-repository-name')),
        'atlas web',
      );
      await clickButton('Track repository');
    },
  },
  {
    id: 'ST-373',
    name: 'Track a repository: suggestions unavailable',
    width: 'chat',
    overlay: true,
    render: context =>
      listed(context, 11, {
        suggestTrackedRepositories: () =>
          Promise.reject(new Error('Session folders could not be scanned.')),
      }),
    play: openDialog,
  },
];
