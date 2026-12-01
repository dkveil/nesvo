import type {
  Computer,
  ConfigurationChange,
  DesktopApi,
} from '@nesvo/contracts';
import { ConfigurationChangeRow } from '@/features/configuration/change-row';
import type { HostedConfigurationChange } from '@/features/configuration/use-configuration-changes';
import { ConfigurationHistorySettings } from '@/widgets/settings/configuration-settings';
import type { Scenario, ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { createSessionFactory } from '../fixtures/sessions';
import { stubConfigurationApi } from '../fixtures/stub-api';
import { SettingsHarness } from './settings-harness';
import {
  chooseOption,
  clickButton,
  clickLabel,
  configurationError,
  openSelect,
  settingsApi,
  waitForText,
} from './settings-play';
import {
  appliedOverrides,
  createChangeFactory,
  RUN_ID,
  SESSION_ID,
} from './configuration-fixtures';

type ConfigurationApi = DesktopApi['configuration'];

const historyPage =
  (
    changes: HostedConfigurationChange[],
    next: number | null = null,
  ): ConfigurationApi['history'] =>
  async () => ({ ok: true, kind: 'history', page: { changes, next } });

type HistoryOptions = {
  computer?: Computer;
  configuration?: Partial<ConfigurationApi>;
};

const history = ({
  computer = localComputer(),
  configuration = {},
}: HistoryOptions) => (
  <SettingsHarness
    label="Change history"
    api={settingsApi({ configuration: stubConfigurationApi(configuration) })}
  >
    <ConfigurationHistorySettings
      computer={computer}
      openSession={() => undefined}
    />
  </SettingsHarness>
);

const listed = (
  changes: HostedConfigurationChange[],
  configuration: Partial<ConfigurationApi> = {},
) =>
  history({
    configuration: { history: historyPage(changes), ...configuration },
  });

type RowOptions = {
  online?: boolean;
  api?: Partial<DesktopApi>;
  configuration?: Partial<ConfigurationApi>;
};

const row = (
  change: HostedConfigurationChange,
  { online = true, api = {}, configuration = {} }: RowOptions = {},
) => (
  <SettingsHarness
    label="Change history"
    api={settingsApi({
      configuration: stubConfigurationApi(configuration),
      ...api,
    })}
  >
    <ConfigurationChangeRow
      change={change}
      computer="Studio Mac"
      online={online}
      onOpenSession={() => undefined}
    />
  </SettingsHarness>
);

const reviewRequired = (message: string) =>
  configurationError(message, 'review-required');

const openDiff = (name: string) => () => clickLabel(`Review diff for ${name}`);

const ruleSession = (context: ScenarioContext) =>
  createSessionFactory(context.clock, 3402).session({
    id: SESSION_ID,
    runId: RUN_ID,
    provider: 'Claude Code',
    model: 'sonnet',
    title: 'Fix flaky checkout test',
    status: 'running',
    pendingApprovals: [
      {
        id: 'approval-bun-test',
        kind: 'command',
        title: 'Run bun test packages/checkout',
        detail: 'bun test packages/checkout',
        directory: null,
        fingerprint: 'c'.repeat(64),
        allowPattern: { tool: 'Bash', pattern: 'bun test:*' },
      },
    ],
  });

const allowRuleEffect = {
  kind: 'claude-allow-rule',
  sessionId: SESSION_ID,
  runId: RUN_ID,
  requestId: 'approval-bun-test',
  fingerprint: 'c'.repeat(64),
  scope: 'session',
} as const;

const allowRule = (
  context: ScenarioContext,
  configuration: Partial<ConfigurationApi> = {},
) => {
  const change = createChangeFactory(
    context.clock,
    3410,
  )({
    target: { area: 'authority', subject: 'claude-allow-rule', id: 'bun-test' },
    label: 'Claude allow rule · bun test',
    classification: 'authority',
    ownerEffect: allowRuleEffect,
  });
  const session = ruleSession(context);
  return row(change, {
    api: {
      getSession: async () => session,
      claudeAutonomy: async () => ({
        fullAccessEnabled: false,
        rules: [],
        validation: { error: null, pattern: 'bun test:*' },
      }),
    },
    configuration,
  });
};

const submitRule = async () => {
  await clickButton('Open confirmation');
  await waitForText('Review Claude allow rule');
  await new Promise(resolve => window.setTimeout(resolve, 400));
  document
    .querySelector<HTMLFormElement>('[role="dialog"] form')
    ?.requestSubmit();
};

const statuses: ConfigurationChange['status'][] = [
  'pending',
  'applied',
  'dismissed',
  'conflicted',
  'undone',
  'inspection-required',
];

export const changeHistoryScenarios: Scenario[] = [
  {
    id: 'ST-260',
    name: 'Change history: offline',
    width: 'chat',
    render: () =>
      history({ computer: localComputer({ status: 'disconnected' }) }),
  },
  {
    id: 'ST-261',
    name: 'Change history: no changes in this view',
    width: 'chat',
    render: () => listed([]),
  },
  {
    id: 'ST-262',
    name: 'Change history: area and status filters',
    width: 'chat',
    height: 720,
    render: context => {
      const change = createChangeFactory(context.clock, 3403);
      return listed([change(), change(appliedOverrides(context.clock))]);
    },
    play: async () => {
      await chooseOption(
        () => document.querySelector('[aria-label="Configuration area"]'),
        'Inbox rules',
      );
      await openSelect(() =>
        document.querySelector('[aria-label="Configuration status"]'),
      );
    },
  },
  {
    id: 'ST-263',
    name: 'Change history: load error',
    width: 'chat',
    render: () =>
      history({
        configuration: {
          history: async () =>
            configurationError(
              'Change history is unavailable while the host restarts.',
            ),
        },
      }),
  },
  {
    id: 'ST-264',
    name: 'Change history: load more',
    width: 'chat',
    render: context => {
      const change = createChangeFactory(context.clock, 3404);
      return history({
        configuration: {
          history: historyPage(
            [change(), change(appliedOverrides(context.clock)), change()],
            3,
          ),
        },
      });
    },
  },
  {
    id: 'ST-265',
    name: 'Change history: one row per status',
    width: 'chat',
    render: context => {
      const change = createChangeFactory(context.clock, 3405);
      return listed(
        statuses.map(status =>
          change({
            status,
            label: `Inbox rule · ${status}`,
            decidedBy: status === 'pending' ? null : 'owner',
          }),
        ),
      );
    },
  },
  {
    id: 'ST-266',
    name: 'Change history: assistant and permission sources',
    width: 'chat',
    render: context => {
      const change = createChangeFactory(context.clock, 3406);
      return listed([
        change({
          source: { kind: 'assistant', sessionId: SESSION_ID },
          label: 'Inbox rule drafted by the assistant',
        }),
        change({
          target: {
            area: 'authority',
            subject: 'session-mode',
            id: SESSION_ID,
          },
          label: 'Permission mode · Fix flaky checkout test',
          classification: 'authority',
          sessionMode: {
            sessionId: SESSION_ID,
            modeRevision: 2,
            from: 'supervised',
            to: 'auto',
            provider: 'Codex',
          },
        }),
      ]);
    },
  },
  {
    id: 'ST-267',
    name: 'Change row: review diff',
    width: 'chat',
    render: context => row(createChangeFactory(context.clock, 3407)()),
    play: openDiff('triage-bugs'),
  },
  {
    id: 'ST-268',
    name: 'Change row: truncated diff',
    width: 'chat',
    render: context =>
      row(
        createChangeFactory(
          context.clock,
          3408,
        )({
          diff: {
            text: '--- a/workflows/release.md\n+++ b/workflows/release.md\n@@ -1,400 +1,420 @@\n …',
            truncated: true,
          },
        }),
      ),
    play: openDiff('triage-bugs'),
  },
  {
    id: 'ST-269',
    name: 'Change row: target changed after the preview',
    width: 'chat',
    render: context =>
      row(createChangeFactory(context.clock, 3409)({ status: 'conflicted' })),
    play: openDiff('triage-bugs'),
  },
  {
    id: 'ST-270',
    name: 'Change row: pending accept, dismiss and edit',
    width: 'chat',
    render: context => row(createChangeFactory(context.clock, 3411)()),
    play: openDiff('triage-bugs'),
  },
  {
    id: 'ST-271',
    name: 'Change row: withheld setup recipe',
    width: 'chat',
    render: context =>
      row(
        createChangeFactory(
          context.clock,
          3412,
        )({
          target: { area: 'setup-review', id: 'recipes/web-app' },
          label: 'Recipe · web-app',
          source: { kind: 'system', source: 'setup-profile' },
          operation: 'create',
          baseVersion: { type: 'absent' },
        }),
      ),
    play: openDiff('Recipe · web-app'),
  },
  {
    id: 'ST-272',
    name: 'Change row: applied permission change away from Full access',
    width: 'chat',
    render: context =>
      row(
        createChangeFactory(
          context.clock,
          3413,
        )({
          ...appliedOverrides(context.clock),
          target: {
            area: 'authority',
            subject: 'session-mode',
            id: SESSION_ID,
          },
          label: 'Permission mode · Release notes',
          classification: 'authority',
          sessionMode: {
            sessionId: SESSION_ID,
            modeRevision: 4,
            from: 'full-access',
            to: 'supervised',
            provider: 'Codex',
          },
        }),
      ),
    play: openDiff('Permission mode · Release notes'),
  },
  {
    id: 'ST-273',
    name: 'Change row: Full access review dialog',
    width: 'chat',
    overlay: true,
    render: context => {
      const session = ruleSession(context);
      return row(
        createChangeFactory(
          context.clock,
          3414,
        )({
          target: {
            area: 'authority',
            subject: 'full-access-switch',
            id: 'release-notes',
          },
          label: 'Full access · Release notes',
          classification: 'authority',
          ownerEffect: { kind: 'full-access', sessionId: SESSION_ID },
        }),
        { api: { getSession: async () => session } },
      );
    },
    play: async () => {
      await openDiff('Full access · Release notes')();
      await clickButton('Open confirmation');
    },
  },
  {
    id: 'ST-274a',
    name: 'Change row: review Claude allow rule dialog',
    width: 'chat',
    overlay: true,
    render: context => allowRule(context),
    play: async () => {
      await openDiff('Claude allow rule · bun test')();
      await clickButton('Open confirmation');
    },
  },
  {
    id: 'ST-274b',
    name: 'Change row: Claude allow rule with the device grant warning',
    width: 'chat',
    overlay: true,
    render: context =>
      allowRule(context, {
        completeReview: async () => {
          throw new Error('The proposing device grant changed.');
        },
      }),
    play: async () => {
      await openDiff('Claude allow rule · bun test')();
      await submitRule();
    },
  },
  {
    id: 'ST-275a',
    name: 'Change row: review revoked device proposal',
    width: 'chat',
    overlay: true,
    render: context =>
      row(createChangeFactory(context.clock, 3415)(), {
        configuration: {
          decide: async () =>
            reviewRequired(
              'The device grant changed after Work laptop CLI proposed this change.',
            ),
        },
      }),
    play: async () => {
      await openDiff('triage-bugs')();
      await clickButton('Accept');
    },
  },
  {
    id: 'ST-275b',
    name: 'Change row: save profile recipe confirmation',
    width: 'chat',
    overlay: true,
    render: context =>
      row(
        createChangeFactory(
          context.clock,
          3416,
        )({
          target: {
            area: 'setup-profile-file',
            key: 'recipe',
            name: 'web-app',
          },
          label: 'Recipe · web-app',
          source: { kind: 'assistant', sessionId: SESSION_ID },
        }),
      ),
    play: async () => {
      await openDiff('Recipe · web-app')();
      await clickButton('Accept');
    },
  },
  {
    id: 'ST-275c',
    name: 'Change row: confirm session permission change',
    width: 'chat',
    overlay: true,
    render: context =>
      row(
        createChangeFactory(
          context.clock,
          3417,
        )({
          target: {
            area: 'authority',
            subject: 'session-mode',
            id: SESSION_ID,
          },
          label: 'Permission mode · Fix flaky checkout test',
          sessionMode: {
            sessionId: SESSION_ID,
            modeRevision: 2,
            from: 'supervised',
            to: 'auto',
            provider: 'Codex',
          },
        }),
        {
          configuration: {
            decide: async () =>
              reviewRequired('Confirm the permission change.'),
          },
        },
      ),
    play: async () => {
      await openDiff('Permission mode · Fix flaky checkout test')();
      await clickButton('Review permission change');
    },
  },
  {
    id: 'ST-275d',
    name: 'Change row: confirm configuration change',
    width: 'chat',
    overlay: true,
    render: context =>
      row(
        createChangeFactory(
          context.clock,
          3418,
        )({
          target: {
            area: 'gate-rules',
            scope: { kind: 'global' },
            name: 'block-main-push',
          },
          classification: 'authority',
        }),
      ),
    play: async () => {
      await openDiff('block-main-push')();
      await clickButton('Accept');
    },
  },
  {
    id: 'ST-276',
    name: 'Change row: edit proposal dialog',
    width: 'chat',
    overlay: true,
    render: context =>
      row(createChangeFactory(context.clock, 3419)(), {
        configuration: {
          draft: async () => ({
            ok: true,
            kind: 'draft',
            draft: {
              kind: 'markdown',
              document:
                '---\nname: triage-bugs\nroute: parent\npriority: high\n---\nSend failing CI runs on main to the parent session.\n',
            },
          }),
        },
      }),
    play: async () => {
      await openDiff('triage-bugs')();
      await clickButton('Edit proposal');
    },
  },
  {
    id: 'ST-277a',
    name: 'Change row: offline snapshot',
    width: 'chat',
    render: context =>
      row(createChangeFactory(context.clock, 3420)(), { online: false }),
  },
  {
    id: 'ST-277b',
    name: 'Change row: action error',
    width: 'chat',
    render: context =>
      row(createChangeFactory(context.clock, 3421)(), {
        configuration: {
          decide: async () =>
            configurationError(
              'The rule file changed on disk. Review an updated diff.',
              'conflict',
            ),
        },
      }),
    play: async () => {
      await openDiff('triage-bugs')();
      await clickButton('Accept');
    },
  },
  {
    id: 'ST-278',
    name: 'Change row: compact variant for onboarding approvals',
    width: 'panel',
    render: context => {
      const change = createChangeFactory(context.clock, 3422);
      return (
        <SettingsHarness label="Onboarding approvals" api={settingsApi()}>
          {[
            change(),
            change({
              target: { area: 'setup-review', id: 'agents/hooks' },
              label: 'Claude Code hooks',
              source: { kind: 'system', source: 'setup-profile' },
              setupVerified: true,
            }),
          ].map(item => (
            <ConfigurationChangeRow
              key={item.id}
              change={item}
              computer="Studio Mac"
              online
              compact
            />
          ))}
        </SettingsHarness>
      );
    },
  },
];
