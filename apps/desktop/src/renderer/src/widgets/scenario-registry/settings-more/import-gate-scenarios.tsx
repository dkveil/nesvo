import {
  gateRuleOverviewSchema,
  managerImportCatalogSchema,
  managerImportResultSchema,
  type DesktopApi,
  type ManagerImportCatalog,
  type ManagerImportRow,
} from '@nesvo/contracts';
import { GateRuleSettings } from '@/features/gate-rules/gate-rule-settings';
import { ManagerImportPicker } from '@/features/import-manager';
import type { Scenario, ScenarioContext } from '../scenario';
import { ALL_CAPABILITIES, localComputer } from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { press, typeInto, waitFor } from '../scenario-play';
import { SettingsHarness } from './settings-harness';
import {
  clickButton,
  clickLabel,
  openSelect,
  settingsApi,
  waitForText,
} from './settings-play';

const pending = () => new Promise<never>(() => undefined);

const hex = (seed: number) => seed.toString(16).padStart(64, '0');

const group = (seed: number, title: string, profile: string | null = null) => ({
  kind: 'group' as const,
  key: hex(seed),
  revision: hex(seed + 1000),
  title,
  parent: null,
  archivedAt: null,
  profile,
});

const session = (
  seed: number,
  parent: number | null,
  title: string,
  overrides: Partial<Extract<ManagerImportRow, { kind: 'session' }>> = {},
) => ({
  kind: 'session' as const,
  key: hex(seed),
  revision: hex(seed + 1000),
  title,
  parent: parent === null ? null : hex(parent),
  provider: 'Codex' as const,
  archivedAt: null,
  profile: null,
  disposition: 'ready' as const,
  reason: null,
  ...overrides,
});

const importRows = (context: ScenarioContext) => [
  group(1, 'atlas-web', 'Work'),
  session(2, 1, 'Fix login form validation'),
  session(3, 1, 'Refactor checkout flow', {
    provider: 'Claude Code',
    disposition: 'existing',
  }),
  session(4, 1, 'Spike: GraphQL gateway', {
    disposition: 'blocked',
    reason: 'The conversation file is missing from the store.',
  }),
  group(5, 'billing-service'),
  session(6, 5, 'Nightly invoice export', {
    archivedAt: context.clock.daysAgo(30),
  }),
  session(7, null, 'Migrate CI to Bun', {
    workspaceFallback: 'project-folder',
  }),
];

const catalog = (
  context: ScenarioContext,
  overrides: Partial<ManagerImportCatalog> = {},
): ManagerImportCatalog =>
  managerImportCatalogSchema.parse({
    status: 'ready',
    message: null,
    roots: [],
    groupCount: 2,
    sessionCount: 5,
    profileCount: 1,
    rows: importRows(context),
    nextOffset: null,
    scanId: fixtureId(3950, 1),
    ...overrides,
  });

type ImportOptions = {
  list?: DesktopApi['listManagerImport'];
  adopt?: DesktopApi['adoptManagerImport'];
};

const importPage = ({ list = pending, adopt = pending }: ImportOptions) => {
  const api = settingsApi({
    listManagerImport: list,
    adoptManagerImport: adopt,
  });
  return (
    <SettingsHarness label="Import" api={api}>
      <ManagerImportPicker api={api} computer={localComputer()} />
    </SettingsHarness>
  );
};

const withCatalog = (
  context: ScenarioContext,
  overrides: Partial<ManagerImportCatalog> = {},
  adopt?: DesktopApi['adoptManagerImport'],
) => importPage({ list: async () => catalog(context, overrides), adopt });

const select = async (title: string) => {
  press(
    await waitFor(() =>
      document.querySelector(`[aria-label^="Select ${title}"]`),
    ),
  );
};

const expand = (title: string) => clickLabel(`Expand ${title}`);

const importSelected = async () => {
  await waitForText('atlas-web');
  await expand('atlas-web');
  await select('Fix login form validation');
  await select('Migrate CI to Bun');
  await clickButton('Import selected');
};

const gateRules = (
  read: DesktopApi['gateRules'],
  capabilities = [...ALL_CAPABILITIES],
) => (
  <SettingsHarness label="Workflows" api={settingsApi({ gateRules: read })}>
    <GateRuleSettings computer={localComputer({ capabilities })} />
  </SettingsHarness>
);

export const importGateScenarios: Scenario[] = [
  {
    id: 'ST-404',
    name: 'Import: choose between sources',
    width: 'chat',
    render: context => withCatalog(context),
    play: async () => {
      await waitForText('atlas-web');
      await openSelect(() => document.querySelector('[role="combobox"]'));
    },
  },
  {
    id: 'ST-405',
    name: 'Import: custom data directory',
    width: 'chat',
    render: context => withCatalog(context),
    play: async () => {
      await clickButton('Use a custom directory');
      typeInto(
        await waitFor(() => document.querySelector('form input')),
        '/Users/sam/Library/Application Support/t3code',
      );
    },
  },
  {
    id: 'ST-406',
    name: 'Import: scanning',
    width: 'chat',
    render: () => importPage({}),
  },
  {
    id: 'ST-407a',
    name: 'Import: partial catalog message',
    width: 'chat',
    render: context =>
      withCatalog(context, {
        status: 'partial',
        message: 'Two projects could not be read. The rest are listed.',
      }),
  },
  {
    id: 'ST-407b',
    name: 'Import: catalog error',
    width: 'chat',
    render: () =>
      importPage({
        list: () =>
          Promise.reject(
            new Error('The T3 Code database is locked by another process.'),
          ),
      }),
  },
  {
    id: 'ST-408',
    name: 'Import: choose a data directory',
    width: 'chat',
    render: context =>
      withCatalog(context, {
        status: 'choose-root',
        message: 'Several data directories were found. Choose one.',
        roots: [
          '/Users/sam/Library/Application Support/t3code',
          '/Users/sam/.t3/userdata',
        ],
        rows: [],
        groupCount: 0,
        sessionCount: 0,
        profileCount: 0,
      }),
  },
  {
    id: 'ST-409',
    name: 'Import: ready without items',
    width: 'chat',
    render: context =>
      withCatalog(context, {
        rows: [],
        groupCount: 0,
        sessionCount: 0,
        profileCount: 0,
      }),
  },
  {
    id: 'ST-410',
    name: 'Import: groups and items with an unavailable reason',
    width: 'chat',
    render: context => withCatalog(context),
    play: async () => {
      await waitForText('atlas-web');
      await expand('atlas-web');
      await expand('billing-service');
    },
  },
  {
    id: 'ST-411',
    name: 'Import: worktree removed fallback note',
    width: 'chat',
    render: context =>
      withCatalog(context, {
        rows: [
          session(7, null, 'Migrate CI to Bun', {
            workspaceFallback: 'project-folder',
          }),
          session(8, null, 'Upgrade React to 19.2', {
            workspaceFallback: 'project-folder',
            provider: 'Claude Code',
          }),
        ],
        groupCount: 0,
        sessionCount: 2,
      }),
  },
  {
    id: 'ST-412',
    name: 'Import: selection bar',
    width: 'chat',
    render: context => withCatalog(context),
    play: async () => {
      await waitForText('atlas-web');
      await select('atlas-web');
      await select('Migrate CI to Bun');
    },
  },
  {
    id: 'ST-413',
    name: 'Import: load more',
    width: 'chat',
    render: context => withCatalog(context, { nextOffset: 7 }),
  },
  {
    id: 'ST-414',
    name: 'Import: result after a successful import',
    width: 'chat',
    render: context =>
      withCatalog(context, {}, async input =>
        managerImportResultSchema.parse({
          requestId: input.requestId,
          outcomes: input.selected.map(item => ({
            key: item.key,
            status: 'created',
            reason: null,
          })),
          relations: 1,
          notTransferred: [],
        }),
      ),
    play: importSelected,
  },
  {
    id: 'ST-415',
    name: 'Import: result with skipped items',
    width: 'chat',
    render: context =>
      withCatalog(context, {}, async input =>
        managerImportResultSchema.parse({
          requestId: input.requestId,
          outcomes: input.selected.map((item, index) => ({
            key: item.key,
            status: index === 0 ? 'created' : 'skipped',
            reason:
              index === 0
                ? null
                : 'The project folder no longer exists on this computer.',
          })),
          relations: 0,
          notTransferred: [
            {
              key: hex(2),
              title: 'Fix login form validation',
              reason: 'Attachments are not transferred.',
            },
            {
              key: null,
              title: 'Work profile',
              reason: 'Provider profiles stay in T3 Code.',
            },
          ],
        }),
      ),
    play: async () => {
      await importSelected();
      await clickLabel('Show what was not transferred');
    },
  },
  {
    id: 'ST-416',
    name: 'Gate rules: settings switches',
    width: 'chat',
    render: () =>
      gateRules(async () =>
        gateRuleOverviewSchema.parse({
          enabled: true,
          decisionMemory: false,
          proposals: [],
          generation: null,
        }),
      ),
  },
  {
    id: 'ST-417',
    name: 'Gate rules: unsupported host',
    width: 'chat',
    render: () =>
      gateRules(
        pending,
        ALL_CAPABILITIES.filter(item => item !== 'gate-rules'),
      ),
  },
];
