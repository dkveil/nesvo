import {
  inboxRuleCatalogSchema,
  inboxRuleFieldsSchema,
  inboxRulePresets,
  type Computer,
  type DesktopApi,
  type InboxRuleCatalog,
  type InboxRuleEntry,
} from '@nesvo/contracts';
import { InboxRulesSettings } from '@/widgets/inbox-rules-settings';
import type { Scenario, ScenarioContext } from '../scenario';
import {
  ALL_CAPABILITIES,
  localComputer,
  sshComputer,
} from '../fixtures/computers';
import { FIXTURE_HASH } from '../fixtures/fixture-id';
import { buildProviderStates } from '../fixtures/provider-states';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { typeInto, waitFor } from '../scenario-play';
import { SettingsHarness } from './settings-harness';
import {
  clickButton,
  openSelect,
  settingsApi,
  waitForText,
} from './settings-play';

const pending = () => new Promise<never>(() => undefined);
const LONG_PAGE = 1500;

const ruleText = (name: string, pattern: string) => `---
name: ${name}
description: Hold ${pattern} until I review it.
trigger: command
pattern: "${pattern}"
action: hold
show: [command, diff]
---
{{ session.title }} wants to run \`{{ command }}\`.
`;

type EntryOverrides = Partial<InboxRuleEntry>;

const entry = (
  name: string,
  pattern: string,
  overrides: EntryOverrides = {},
): InboxRuleEntry => ({
  scope: 'global',
  path: `/Users/sam/.nesvo/inbox-rules/${name}.md`,
  contentHash: FIXTURE_HASH,
  text: ruleText(name, pattern),
  name,
  rule: inboxRuleFieldsSchema.parse({
    name,
    description: `Hold ${pattern} until I review it.`,
    trigger: 'command',
    pattern,
    action: 'hold',
    show: ['command', 'diff'],
  }),
  active: true,
  inactiveReason: null,
  issues: [],
  enforcement: [],
  ...overrides,
});

const activeRules = () => [
  entry('review-before-push', 'git push*'),
  entry('confirm-migrations', 'bun run db:migrate*', {
    scope: 'project',
    path: `${PROJECT_DIRECTORY}/.agents/inbox-rules/confirm-migrations.md`,
  }),
];

const catalog = (overrides: Partial<InboxRuleCatalog> = {}): InboxRuleCatalog =>
  inboxRuleCatalogSchema.parse({
    roots: { global: '/Users/sam/.nesvo/inbox-rules', project: null },
    projectTrust: 'none',
    rules: activeRules(),
    issues: [],
    defaultRoute: 'inbox',
    ...overrides,
  });

type RulesOptions = {
  computer?: Computer;
  defaultFolder?: string | null;
  overrides?: Partial<DesktopApi>;
};

const inboxRules = (
  context: ScenarioContext,
  {
    computer = localComputer(),
    defaultFolder = null,
    overrides = {},
  }: RulesOptions,
) => {
  const api = settingsApi({
    chooseDirectory: pending,
    listInboxRules: async () => catalog(),
    validateInboxRule: async input => ({
      rule: inboxRuleFieldsSchema.parse({
        name: 'my-rule',
        trigger: 'command',
        pattern: 'git push*',
        action: 'hold',
      }),
      issues: input.text.includes('my-rule')
        ? []
        : [
            {
              severity: 'warning',
              path: 'show',
              line: 7,
              message: 'Codex cannot show the diff in read-only mode.',
            },
          ],
    }),
    saveInboxRule: pending,
    deleteInboxRule: pending,
    setInboxRuleEnabled: pending,
    proposeInboxRule: pending,
    saveInboxSettings: pending,
    ...overrides,
  });
  return (
    <SettingsHarness label="Inbox rules" api={api}>
      <InboxRulesSettings
        computer={computer}
        defaultFolder={defaultFolder}
        statuses={buildProviderStates(context.clock)}
        onRefreshProvider={() => undefined}
        api={api}
        onEditProfile={() => undefined}
        onViewProfile={() => undefined}
      />
    </SettingsHarness>
  );
};

const withCatalog = (
  context: ScenarioContext,
  overrides: Partial<InboxRuleCatalog>,
  options: RulesOptions = {},
) =>
  inboxRules(context, {
    ...options,
    overrides: {
      listInboxRules: async () => catalog(overrides),
      ...options.overrides,
    },
  });

const afterRules = () => waitForText('review-before-push');

const describeRule = async () => {
  typeInto(
    await waitFor(() =>
      document.querySelector('textarea[aria-label="Describe a rule"]'),
    ),
    'Before a migration runs, show me the command and wait.',
  );
};

const proposedText = `---
name: confirm-migrations
description: Wait before any database migration.
trigger: command
pattern: "*migrate*"
action: hold
show: [command]
---
{{ session.title }} wants to migrate the database.
`;

export const inboxRulesScenarios: Scenario[] = [
  {
    id: 'ST-331',
    name: 'Inbox rules: host too old',
    width: 'chat',
    render: context =>
      inboxRules(context, {
        computer: localComputer({
          capabilities: ALL_CAPABILITIES.filter(item => item !== 'inbox-rules'),
        }),
      }),
  },
  {
    id: 'ST-332',
    name: 'Inbox rules: computer offline',
    width: 'chat',
    render: context =>
      inboxRules(context, {
        computer: localComputer({ status: 'disconnected' }),
      }),
  },
  {
    id: 'ST-333',
    name: 'Inbox rules: load error',
    width: 'chat',
    render: context =>
      inboxRules(context, {
        overrides: {
          listInboxRules: () =>
            Promise.reject(new Error('The rule folder is not readable.')),
        },
      }),
  },
  {
    id: 'ST-334',
    name: 'Inbox rules: default route select',
    width: 'chat',
    render: context => inboxRules(context, {}),
    play: async () => {
      await afterRules();
      await openSelect(() =>
        document.querySelector('[aria-label="Default decision route"]'),
      );
    },
  },
  {
    id: 'ST-335',
    name: 'Inbox rules: default route managed by the profile',
    width: 'chat',
    render: context =>
      withCatalog(context, {
        profileManagedRouting: true,
        defaultRoute: 'both',
      }),
  },
  {
    id: 'ST-336',
    name: 'Inbox rules: local project folder chooser',
    width: 'chat',
    render: context =>
      withCatalog(
        context,
        {
          roots: {
            global: '/Users/sam/.nesvo/inbox-rules',
            project: `${PROJECT_DIRECTORY}/.agents/inbox-rules`,
          },
          projectTrust: 'trusted',
        },
        { defaultFolder: PROJECT_DIRECTORY },
      ),
  },
  {
    id: 'ST-337',
    name: 'Inbox rules: remote project folder field',
    width: 'chat',
    render: context =>
      inboxRules(context, {
        computer: sshComputer(),
        defaultFolder: '/home/nesvo/projects/atlas-api',
      }),
  },
  {
    id: 'ST-338',
    name: 'Inbox rules: untrusted project warning',
    width: 'chat',
    render: context =>
      withCatalog(
        context,
        { projectTrust: 'untrusted' },
        { defaultFolder: PROJECT_DIRECTORY },
      ),
  },
  {
    id: 'ST-339',
    name: 'Inbox rules: loading',
    width: 'chat',
    render: context =>
      inboxRules(context, { overrides: { listInboxRules: pending } }),
  },
  {
    id: 'ST-340',
    name: 'Inbox rules: no rules',
    width: 'chat',
    render: context => withCatalog(context, { rules: [] }),
  },
  {
    id: 'ST-341',
    name: 'Inbox rules: active rules',
    width: 'chat',
    render: context => inboxRules(context, {}),
  },
  {
    id: 'ST-342',
    name: 'Inbox rules: inactive rule with reason',
    width: 'chat',
    render: context =>
      withCatalog(context, {
        rules: [
          ...activeRules(),
          entry('hold-force-push', 'git push --force*', {
            active: false,
            inactiveReason: 'Shadowed by a project rule',
          }),
        ],
      }),
  },
  {
    id: 'ST-343',
    name: 'Inbox rules: rule from the profile',
    width: 'chat',
    render: context =>
      withCatalog(context, {
        rules: [
          entry('team-release-gate', 'gh release create*', {
            fromProfile: true,
          }),
          ...activeRules(),
        ],
      }),
  },
  {
    id: 'ST-344',
    name: 'Inbox rules: rule with issues and limited enforcement',
    width: 'chat',
    render: context =>
      withCatalog(context, {
        rules: [
          entry('broken-rule', 'npm publish*', {
            rule: null,
            active: false,
            inactiveReason: 'Invalid',
            issues: [
              {
                severity: 'error',
                path: 'action',
                line: 6,
                message: 'action: Invalid option: expected one of hold|notify',
              },
              {
                severity: 'warning',
                path: 'show',
                line: 7,
                message: 'The diff is shown only for local checkouts.',
              },
            ],
          }),
          entry('watch-deploys', 'kubectl apply*', {
            enforcement: [
              {
                provider: 'Codex',
                modes: ['auto'],
                status: 'unsupported',
                detail:
                  'Codex runs commands without asking in Auto, so Nesvo cannot hold them.',
              },
            ],
          }),
        ],
      }),
  },
  {
    id: 'ST-345',
    name: 'Inbox rules: rule file editor',
    width: 'chat',
    height: LONG_PAGE,
    render: context => inboxRules(context, {}),
    play: async () => {
      await afterRules();
      await clickButton('New rule');
    },
  },
  {
    id: 'ST-346',
    name: 'Inbox rules: proposed rule review',
    width: 'chat',
    height: LONG_PAGE,
    render: context =>
      inboxRules(context, {
        overrides: {
          proposeInboxRule: async () => ({
            text: proposedText,
            rule: inboxRuleFieldsSchema.parse({
              name: 'confirm-migrations',
              trigger: 'command',
              pattern: '*migrate*',
              action: 'hold',
            }),
            issues: [],
          }),
        },
      }),
    play: async () => {
      await afterRules();
      await describeRule();
      await clickButton('Propose a rule');
    },
  },
  {
    id: 'ST-347',
    name: 'Inbox rules: describe a rule',
    width: 'chat',
    height: LONG_PAGE,
    render: context => withCatalog(context, { rules: [] }),
    play: describeRule,
  },
  {
    id: 'ST-348',
    name: 'Inbox rules: suggestions available and added',
    width: 'chat',
    height: LONG_PAGE,
    render: context =>
      withCatalog(context, {
        rules: [
          entry(
            /name: ([a-z0-9-]+)/.exec(inboxRulePresets[0].text)?.[1] ??
              'review-before-push',
            'git push*',
          ),
        ],
      }),
  },
  {
    id: 'ST-349',
    name: 'Inbox rules: delete rule confirmation',
    width: 'chat',
    overlay: true,
    render: context => inboxRules(context, {}),
    play: async () => {
      await afterRules();
      await clickButton('Delete');
    },
  },
];
