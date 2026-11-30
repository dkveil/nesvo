import { TerminalHandoffNotice } from '@/features/session-terminal';
import { SessionIngressItems } from '@/features/session-ingress/session-ingress-history';
import { ProviderUsage } from '@/widgets/provider-rail';
import { CoordinatorWait } from '@/widgets/delegations/coordinator-wait';
import type { Session } from '@/entities/session';
import type { Scenario } from '../scenario';
import { longConversation } from '../fixtures/generators';
import type { SessionFactory } from '../fixtures/sessions';
import { usageStates } from '../fixtures/usage';
import { workerDelegation } from '../fixtures/decisions';
import { press, query, settle, waitFor } from '../scenario-play';
import {
  chatFactory,
  completedConversation,
  LOGIN_PROMPT,
  runningConversation,
} from './chat-sessions';
import { conversationScenario } from './conversation-scenario';

const noop = () => undefined;

const failedRun = (
  factory: SessionFactory,
  error: string,
  overrides: Partial<Session> = {},
) => {
  const runId = factory.runId();
  return completedConversation(
    factory,
    { status: 'failed', error, runId, ...overrides },
    [
      factory.operator(LOGIN_PROMPT, { runId, state: 'failed' }),
      factory.agent('', { runId, state: 'failed' }),
    ],
  );
};

const interruptedRun = (
  factory: SessionFactory,
  reason: 'host-shutdown' | 'host-restart' | 'provider-disconnected',
  overrides: Partial<Session> = {},
) => {
  const runId = factory.runId();
  return completedConversation(
    factory,
    {
      status: 'interrupted',
      runId,
      interruption: { runId, reason, at: factory.clock.minutesAgo(3) },
      ...overrides,
    },
    [
      factory.operator(LOGIN_PROMPT, { runId, state: 'interrupted' }),
      factory.agent('The error paragraph is rendered with', {
        runId,
        state: 'interrupted',
      }),
    ],
  );
};

export const failureScenarios: Scenario[] = [
  conversationScenario(
    'F01',
    'Failed run with Resend last message',
    801,
    factory => ({
      session: failedRun(factory, 'Codex exited with code 1.'),
    }),
  ),
  conversationScenario('F02', 'Sign-in problem', 802, factory => ({
    session: failedRun(
      factory,
      'Codex is not signed in on this computer. Run codex login and try again.',
      { failureCause: { kind: 'sign-in-required', provider: 'Codex' } },
    ),
  })),
  conversationScenario('F03', 'Usage limit with reset time', 803, factory => ({
    session: failedRun(
      factory,
      'Usage limit reached for Claude Code. Your limit resets at 4:00 PM.',
      {
        provider: 'Claude Code',
        model: 'sonnet',
        failureCause: {
          kind: 'usage-limit',
          provider: 'Claude Code',
          limitKind: 'account',
          resetsAt: factory.clock.minutesAhead(60),
        },
      },
    ),
  })),
  conversationScenario('F04', 'Provider disconnected', 804, factory => ({
    session: interruptedRun(factory, 'provider-disconnected', {
      failureCause: {
        kind: 'provider-disconnected',
        provider: 'Codex',
        exitCode: 1,
      },
    }),
  })),
  conversationScenario(
    'F05a',
    'Interrupted when Nesvo closed',
    805,
    factory => ({ session: interruptedRun(factory, 'host-shutdown') }),
  ),
  conversationScenario(
    'F05b',
    'Interrupted by a host restart',
    806,
    factory => ({ session: interruptedRun(factory, 'host-restart') }),
  ),
  conversationScenario('F06', 'Network error', 807, factory => ({
    session: failedRun(
      factory,
      'stream error: connection reset by peer (api.openai.com)',
    ),
  })),
  conversationScenario(
    'F07',
    'Cost budget refusal with Manage budgets',
    808,
    factory => ({
      session: completedConversation(factory),
      error:
        'Project folder budget “atlas-web” refused this turn. $50.00 of $50.00 used this month.',
    }),
  ),
  conversationScenario('F08', 'Compaction failed', 809, factory => ({
    session: completedConversation(factory, {
      provider: 'Claude Code',
      model: 'sonnet',
    }),
    error: 'Compaction failed: Claude Code returned no summary.',
  })),
  conversationScenario(
    'F09',
    'Interruption line on a message',
    810,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator(LOGIN_PROMPT, { runId }),
          factory.agent('The error paragraph is rendered with', {
            runId,
            state: 'interrupted',
            interruption: {
              runId,
              reason: 'host-restart',
              at: factory.clock.minutesAgo(30),
            },
          }),
          ...factory.exchange('Continue.', 'Done.', { minutesAgo: 5 }),
        ]),
      };
    },
  ),
  conversationScenario(
    'F10',
    'Offline snapshot: work may still be running',
    811,
    factory => ({
      session: runningConversation(factory),
      connected: false,
    }),
  ),
  conversationScenario(
    'F11',
    'Earlier messages could not be loaded',
    812,
    factory => {
      const session = completedConversation(factory);
      return {
        session: { ...session, messageCount: 48 },
        onLoadEarlier: async () => {
          throw new Error('The host did not answer.');
        },
      };
    },
    {
      play: async root => {
        const button = await waitFor(() =>
          [...root.querySelectorAll('button')].find(item =>
            item.textContent?.startsWith('Show earlier messages'),
          ),
        );
        press(button);
      },
    },
  ),
  conversationScenario(
    'F12',
    'Failed and interrupted chips without activity',
    813,
    factory => {
      const first = factory.runId();
      const second = factory.runId();
      return {
        session: completedConversation(factory, { status: 'failed' }, [
          factory.operator('Try the first approach.', {
            runId: first,
            state: 'interrupted',
          }),
          factory.operator('Try again.', { runId: second, state: 'failed' }),
        ]),
      };
    },
  ),
  conversationScenario('F13', 'Result could not be saved', 814, factory => ({
    session: failedRun(
      factory,
      'The turn finished, but the result could not be saved: the diff exceeded 200,000 characters.',
    ),
  })),
  conversationScenario(
    'RC1',
    'Resend last message after a failure',
    821,
    factory => ({ session: failedRun(factory, 'Codex exited with code 1.') }),
  ),
  conversationScenario(
    'RC2',
    'Write a follow-up after an interruption',
    822,
    factory => ({ session: interruptedRun(factory, 'host-restart') }),
  ),
  conversationScenario(
    'RC4',
    'Coordinator recovery: Continue coordinator',
    823,
    factory => ({
      session: interruptedRun(factory, 'host-restart', {
        role: 'orchestrator',
        interruption: {
          runId: factory.runId(),
          reason: 'host-restart',
          recovery: 'coordinator',
          at: factory.clock.minutesAgo(2),
        },
      }),
      coordinatorRecovery: true,
    }),
  ),
  conversationScenario(
    'RC5',
    'Workers interrupted by a restart: Continue and Continue all',
    824,
    factory => {
      const session = completedConversation(factory, { role: 'orchestrator' });
      const runId = session.runId ?? '';
      const workers = ['Audit form accessibility', 'Check focus order'].map(
        title =>
          completedConversation(factory, {
            title,
            role: 'worker',
            status: 'interrupted',
            parentId: session.id,
            parentRunId: runId,
            interruption: {
              runId: factory.runId(),
              reason: 'host-restart',
              at: factory.clock.minutesAgo(4),
            },
          }),
      );
      return {
        session: {
          ...session,
          delegations: workers.map(worker =>
            workerDelegation(factory, runId, {
              title: worker.title,
              status: 'interrupted',
              childSessionId: worker.id,
            }),
          ),
        },
        workers,
        restartError: '',
      };
    },
  ),
  conversationScenario(
    'RC6',
    'Terminal handoff replaces the composer',
    825,
    factory => {
      const session = completedConversation(factory, {
        provider: 'Claude Code',
        model: 'sonnet',
        externalAttachment: { attachedAt: factory.clock.minutesAgo(6) },
      });
      return {
        session,
        handoff: (
          <TerminalHandoffNotice
            provider={session.provider}
            attachedAt={factory.clock.minutesAgo(6)}
            terminal="Windows Terminal"
            pending={false}
            disabled={false}
            onReturn={noop}
          />
        ),
      };
    },
  ),
  conversationScenario(
    'OF1',
    'Composer disabled while disconnected',
    831,
    factory => ({
      session: completedConversation(factory),
      connected: false,
      canSend: false,
      canQueue: false,
    }),
  ),
  conversationScenario(
    'OF2',
    'Decision cards inactive until the connection returns',
    832,
    factory => ({
      session: runningConversation(factory, {
        pendingApprovals: [
          {
            id: 'approval-offline',
            kind: 'command',
            title: 'Run bun test',
            detail: 'bun test',
            directory: null,
          },
        ],
      }),
      connected: false,
      approvalsEnabled: false,
    }),
  ),
  conversationScenario(
    'OF3',
    'Remote computer offline with last known activity',
    833,
    factory => ({
      session: runningConversation(factory, {
        hostId: '5ce09001-0000-4000-8000-000000000001',
        directory: '/home/nesvo/projects/atlas-api',
      }),
      connected: false,
    }),
  ),
  {
    id: 'LM1',
    name: 'Provider usage limit with reset time',
    frame: 'panel',
    height: 360,
    render: context => (
      <div className="p-4">
        <ProviderUsage
          hostId="local"
          computerName="Studio Mac"
          connected
          states={usageStates(context.clock, 'current-low', 'current-low')}
          onRefresh={noop}
          layout="row"
        />
      </div>
    ),
    play: async root => {
      press(await waitFor(() => query(root, 'button')));
      await settle();
    },
  },
  conversationScenario(
    'LM2',
    'Disk space hold and branch lease messages',
    841,
    factory => ({
      session: failedRun(
        factory,
        'Not enough disk space on Studio Mac: 1.2 GB free, 5 GB needed to create the worktree.\nBranch nesvo/login-fixes is leased by “Refactor auth hooks”.',
      ),
    }),
  ),
  conversationScenario('LM3', 'Cost warning on a reply', 842, factory => {
    const runId = factory.runId();
    return {
      session: completedConversation(factory, {}, [
        factory.operator(LOGIN_PROMPT, { runId }),
        factory.agent('Done.', {
          runId,
          costWarning:
            'This session has used $18.40 of its $20.00 budget this month.',
        }),
      ]),
    };
  }),
  conversationScenario(
    'LM4',
    'External messages banner',
    843,
    (factory, context) => ({
      session: completedConversation(factory),
      mcpNotice: (
        <SessionIngressItems
          entries={[
            {
              receipt: {
                id: factory.id(),
                computerId: factory.id(),
                source: 'GitHub watcher',
                provenance: {
                  kind: 'watcher',
                  id: factory.id(),
                  label: 'Pull request comments',
                },
                kind: 'send',
                destination: 'session',
                status: 'delivered',
                sessionId: factory.id(),
                groupId: null,
                inboxId: null,
                at: context.clock.minutesAgo(3),
                reason: null,
              },
              text: 'New review comment on pull request #482: please keep the typed password.',
              changes: [],
            },
          ]}
          onOpen={noop}
        />
      ),
    }),
  ),
  conversationScenario('LM5', 'Finished worktree session', 844, factory => ({
    session: completedConversation(factory),
    finishedWorktree: true,
  })),
  conversationScenario('LM6', 'Light appearance sample', 845, factory => ({
    session: completedConversation(factory),
  })),
  conversationScenario(
    'LS1',
    'Long conversation with deferred rendering',
    851,
    factory => {
      const session = completedConversation(
        factory,
        {},
        longConversation(factory, 75),
      );
      return { session: { ...session, messageCount: 300 } };
    },
  ),
  conversationScenario('LS2', 'Jump to a message from search', 852, factory => {
    const messages = longConversation(factory, 20);
    const target = messages[10];
    return {
      session: completedConversation(factory, {}, messages),
      messageTarget: target ? { id: target.id } : null,
    };
  }),
  conversationScenario(
    'LS3',
    'Narrow window reflow',
    853,
    factory => ({ session: completedConversation(factory) }),
    { frame: 'panel' },
  ),
  {
    id: 'W13b',
    name: 'Coordinator waiting while you are away',
    frame: 'chat',
    height: 320,
    render: context => {
      const factory = chatFactory(context, 860);
      const session = runningConversation(factory, { role: 'orchestrator' });
      const runId = session.runId ?? '';
      const worker = runningConversation(factory, {
        title: 'Audit form accessibility',
        role: 'worker',
        parentId: session.id,
        parentRunId: runId,
      });
      const waiting = {
        ...session,
        status: 'completed' as const,
        coordinatorWait: {
          runId,
          cursor: 0,
          startedAt: factory.clock.minutesAgo(5),
          away: true,
          workers: [{ sessionId: worker.id, runId: worker.runId }],
        },
      };
      return (
        <div className="p-4">
          <CoordinatorWait
            session={waiting}
            sessions={[waiting, worker]}
            enabled
            onContinue={async () => undefined}
          />
        </div>
      );
    },
  },
];
