import { blocked, type Scenario } from '../scenario';
import { buildActivity, typicalActivities } from '../fixtures/activities';
import { buildReview } from '../fixtures/reviews';
import type { SessionFactory } from '../fixtures/sessions';
import { longConversation } from '../fixtures/generators';
import { press, query, queryAll, settle, waitFor } from '../scenario-play';
import {
  completedConversation,
  LOGIN_PROMPT,
  LOGIN_REPLY,
  runningConversation,
} from './chat-sessions';
import { conversationScenario } from './conversation-scenario';

const expandActivity = async (root: HTMLElement) => {
  const summary = await waitFor(() => query(root, 'summary'));
  press(summary);
  await settle();
};

const expandAll = async (root: HTMLElement) => {
  await waitFor(() => query(root, 'summary'));
  for (const summary of queryAll(root, 'summary')) {
    press(summary);
    await settle();
  }
};

const turnWith = (
  factory: SessionFactory,
  activities: (runId: string) => ReturnType<typeof typicalActivities>,
  overrides: Parameters<typeof completedConversation>[1] = {},
) => {
  const runId = factory.runId();
  return completedConversation(
    factory,
    { activities: activities(runId), ...overrides },
    [
      factory.operator(LOGIN_PROMPT, { runId }),
      factory.agent(LOGIN_REPLY, { runId }),
    ],
  );
};

export const activityScenarios: Scenario[] = [
  conversationScenario(
    'R01',
    'Collapsed activity summary with reads and searches',
    451,
    factory => ({ session: completedConversation(factory) }),
  ),
  conversationScenario(
    'R02',
    'Expanded batches and single rows',
    452,
    factory => ({
      session: turnWith(factory, runId => [
        ...typicalActivities(factory, runId),
        ...['a', 'b', 'c', 'd'].map(name =>
          buildActivity(factory, runId, 'read', {
            title: `Read src/login/${name}.ts`,
          }),
        ),
      ]),
    }),
    { play: expandActivity, height: 760 },
  ),
  conversationScenario(
    'R03',
    'Live current call with elapsed time',
    453,
    factory => {
      const session = runningConversation(factory);
      return {
        session: {
          ...session,
          activities: [
            buildActivity(factory, session.runId ?? '', 'read'),
            buildActivity(factory, session.runId ?? '', 'command', {
              status: 'running',
              completedAt: null,
              output: '$ bun test src/login\n✓ renders the email field',
            }),
          ],
        },
      };
    },
  ),
  conversationScenario(
    'R04',
    'File change with path list',
    454,
    factory => ({
      session: turnWith(factory, runId => [
        buildActivity(factory, runId, 'file-change'),
      ]),
    }),
    { play: expandAll },
  ),
  conversationScenario(
    'R05',
    'Failed activity with count',
    455,
    factory => ({
      session: turnWith(factory, runId => [
        ...typicalActivities(factory, runId),
        buildActivity(factory, runId, 'command', {
          title: 'bun run lint',
          status: 'failed',
          output: 'src/login/login-form.tsx\n  41:7  error  Unexpected any',
        }),
      ]),
    }),
    { play: expandActivity },
  ),
  conversationScenario(
    'R06',
    'Declined, stopped and interrupted activities',
    456,
    factory => ({
      session: turnWith(factory, runId => [
        buildActivity(factory, runId, 'command', {
          title: 'git push origin HEAD',
          status: 'declined',
        }),
        buildActivity(factory, runId, 'command', {
          title: 'bun test --watch',
          status: 'stopped',
        }),
        buildActivity(factory, runId, 'tool', {
          status: 'interrupted',
        }),
      ]),
    }),
    { play: expandActivity },
  ),
  conversationScenario(
    'R07',
    'Truncated activity and rows omitted by the limit',
    457,
    factory => {
      const session = turnWith(factory, runId =>
        Array.from({ length: 12 }, (_, index) =>
          buildActivity(factory, runId, 'command', {
            title: `bun test shard ${index + 1}`,
            truncated: index === 0,
            output: index === 0 ? 'x'.repeat(4000) : '',
          }),
        ),
      );
      return {
        session: {
          ...session,
          activitiesTruncated: true,
          activityTruncatedRunIds: session.runId ? [session.runId] : [],
        },
      };
    },
    { play: expandActivity },
  ),
  conversationScenario(
    'R08',
    'Run without saved tool activity',
    458,
    factory => ({ session: turnWith(factory, () => []) }),
  ),
  conversationScenario('R09', 'Offline last known activity', 459, factory => {
    const session = runningConversation(factory);
    return {
      connected: false,
      session: {
        ...session,
        activities: typicalActivities(factory, session.runId ?? ''),
      },
    };
  }),
  conversationScenario('R10', 'Waiting for children label', 460, factory => {
    const session = runningConversation(factory, {
      role: 'orchestrator',
    });
    const runId = session.runId ?? '';
    const worker = runningConversation(factory, {
      title: 'Audit form accessibility',
      role: 'worker',
      parentId: session.id,
      parentRunId: runId,
    });
    return {
      workers: [worker],
      session: {
        ...session,
        coordinatorWait: {
          runId,
          cursor: 0,
          startedAt: factory.clock.minutesAgo(1),
          away: false,
          workers: [{ sessionId: worker.id, runId: worker.runId }],
        },
        activities: [buildActivity(factory, runId, 'read')],
      },
    };
  }),
  blocked(
    'R11',
    'Tool call visibility: Compact or All',
    'Not implemented: no setting or prop switches the activity list between compact and full rows (widgets/session-activity/index.tsx:236 always groups rows). Listed so the gap stays visible.',
  ),
  conversationScenario(
    'C01',
    'Command row with output',
    471,
    factory => ({
      session: turnWith(factory, runId => [
        buildActivity(factory, runId, 'command'),
      ]),
    }),
    { play: expandAll },
  ),
  conversationScenario(
    'C02',
    'Command with a non-zero exit',
    472,
    factory => ({
      session: turnWith(factory, runId => [
        buildActivity(factory, runId, 'command', {
          title: 'bun test src/login',
          status: 'failed',
          output:
            '✗ shows a validation message next to the email field\n\n 1 pass\n 1 fail\nerror: script "test" exited with code 1',
        }),
      ]),
    }),
    { play: expandAll },
  ),
  conversationScenario(
    'C03',
    'Codex command output',
    473,
    factory => ({
      session: turnWith(
        factory,
        runId => [
          buildActivity(factory, runId, 'command', {
            title: 'rg -n "email-error" src',
            output:
              'src/login/login-form.tsx:41:      <p id="email-error" hidden>\nsrc/login/login-form.test.tsx:7:  screen.getByText("Enter a valid email address.")',
          }),
        ],
        { provider: 'Codex' },
      ),
    }),
    { play: expandAll },
  ),
  conversationScenario(
    'C04',
    'Turn changes tree with counts and Open diff',
    474,
    factory => {
      const session = completedConversation(factory);
      return { session, reviews: [buildReview(factory, session)] };
    },
  ),
  conversationScenario(
    'ST1',
    'Streaming reply as plain text',
    481,
    factory => ({
      session: runningConversation(
        factory,
        {},
        'The error paragraph is rendered with `hidden`, so it never',
      ),
    }),
  ),
  conversationScenario(
    'ST2',
    'Scrolled up with the Scroll to end button',
    482,
    factory => ({
      session: completedConversation(
        factory,
        {},
        longConversation(factory, 20),
      ),
    }),
    {
      play: async root => {
        await settle();
        const scroller = query(root, '[data-slot="scroll-area-viewport"]');
        if (scroller) scroller.scrollTop = 0;
        scroller?.dispatchEvent(new Event('scroll'));
      },
    },
  ),
  conversationScenario('ST3a', 'Stopping a turn', 483, factory => ({
    session: runningConversation(
      factory,
      { status: 'stopping' },
      'Partial reply before Stop',
    ),
  })),
  conversationScenario(
    'ST3b',
    'Stopped marker with partial text kept',
    484,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, { status: 'stopped' }, [
          factory.operator(LOGIN_PROMPT, { runId, state: 'stopped' }),
          factory.agent('The error paragraph is rendered with', {
            runId,
            state: 'stopped',
          }),
        ]),
      };
    },
  ),
  conversationScenario(
    'ST4',
    'Live region announces an approval request',
    485,
    factory => ({
      session: runningConversation(factory, {
        pendingApprovals: [
          {
            id: 'approval-live',
            kind: 'command',
            title: 'Run bun test',
            detail: 'bun test',
            directory: null,
          },
        ],
      }),
    }),
  ),
];
