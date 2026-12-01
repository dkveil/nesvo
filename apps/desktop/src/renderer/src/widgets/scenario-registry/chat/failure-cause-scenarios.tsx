import type { SessionFailureCause } from '@nesvo/contracts';
import type { Session } from '@/entities/session';
import type { Scenario } from '../scenario';
import type { SessionFactory } from '../fixtures/sessions';
import { press, waitFor } from '../scenario-play';
import {
  completedConversation,
  LOGIN_PROMPT,
  runningConversation,
} from './chat-sessions';
import { conversationScenario } from './conversation-scenario';

type EndedState = 'failed' | 'interrupted' | 'stopped';

const endedRun = (
  factory: SessionFactory,
  state: EndedState,
  failureCause: SessionFailureCause | undefined,
  overrides: Partial<Session> = {},
) => {
  const runId = factory.runId();
  return completedConversation(
    factory,
    {
      status: state,
      runId,
      error: null,
      ...(failureCause ? { failureCause } : {}),
      ...overrides,
    },
    [
      factory.operator(LOGIN_PROMPT, { runId, state }),
      factory.agent('', {
        runId,
        state,
        ...(failureCause ? { failureCause } : {}),
      }),
    ],
  );
};

const openDetails = async (root: HTMLElement) =>
  press(
    await waitFor(() =>
      [...root.querySelectorAll('button')].find(
        button => button.textContent?.trim() === 'Details',
      ),
    ),
  );

export const failureCauseScenarios: Scenario[] = [
  conversationScenario('FC01', 'Sign in required', 1201, factory => ({
    session: endedRun(
      factory,
      'failed',
      { kind: 'sign-in-required', provider: 'Claude Code' },
      {
        provider: 'Claude Code',
        model: 'sonnet',
        error: 'Claude Code reported: authentication failed.',
      },
    ),
  })),
  conversationScenario(
    'FC02',
    'Account limit before its reset',
    1202,
    factory => ({
      session: endedRun(
        factory,
        'failed',
        {
          kind: 'usage-limit',
          provider: 'Claude Code',
          limitKind: 'account',
          resetsAt: factory.clock.minutesAhead(120),
        },
        {
          provider: 'Claude Code',
          model: 'sonnet',
          error: 'Claude AI usage limit reached.',
        },
      ),
    }),
  ),
  conversationScenario(
    'FC03',
    'Account limit after its reset',
    1203,
    factory => ({
      session: endedRun(
        factory,
        'failed',
        {
          kind: 'usage-limit',
          provider: 'Codex',
          limitKind: 'account',
          resetsAt: factory.clock.minutesAgo(10),
        },
        { error: 'You have hit your usage limit.' },
      ),
    }),
  ),
  conversationScenario(
    'FC04',
    'Rate limit without a reset time',
    1204,
    factory => ({
      session: endedRun(
        factory,
        'failed',
        { kind: 'usage-limit', provider: 'Codex', limitKind: 'rate' },
        { error: 'Rate limit reached for requests.' },
      ),
    }),
  ),
  conversationScenario(
    'FC05',
    'Provider disconnected with exit details',
    1205,
    factory => ({
      session: endedRun(
        factory,
        'failed',
        {
          kind: 'provider-disconnected',
          provider: 'Claude Code',
          exitCode: 137,
          signal: 'SIGKILL',
        },
        {
          provider: 'Claude Code',
          model: 'sonnet',
          error: 'Claude Code exited before the turn finished.',
        },
      ),
    }),
    { play: openDetails },
  ),
  conversationScenario(
    'FC06',
    'Provider error with a category',
    1206,
    factory => ({
      session: endedRun(
        factory,
        'failed',
        {
          kind: 'provider-error',
          provider: 'Codex',
          category: 'internalServerError',
        },
        { error: 'The model service returned an internal error.' },
      ),
    }),
    { play: openDetails },
  ),
  conversationScenario('FC07', 'Stopped by the operator', 1207, factory => ({
    session: endedRun(factory, 'stopped', {
      kind: 'interrupted',
      reason: 'stopped',
    }),
  })),
  conversationScenario(
    'FC08',
    'Interrupted by host shutdown',
    1208,
    factory => {
      const session = endedRun(factory, 'interrupted', {
        kind: 'interrupted',
        reason: 'host-shutdown',
      });
      return {
        session: {
          ...session,
          error:
            'The host shut down before the run finished. Inspect the workspace before continuing; no task was replayed.',
          interruption: {
            runId: session.runId ?? '',
            reason: 'host-shutdown',
            at: factory.clock.minutesAgo(4),
          },
        },
      };
    },
  ),
  conversationScenario(
    'FC09',
    'Recovered after a host restart',
    1209,
    factory => {
      const session = endedRun(factory, 'interrupted', {
        kind: 'interrupted',
        reason: 'host-restart',
      });
      return {
        session: {
          ...session,
          interruption: {
            runId: session.runId ?? '',
            reason: 'host-restart',
            at: factory.clock.minutesAgo(4),
          },
        },
      };
    },
  ),
  conversationScenario(
    'FC10',
    'Earlier run keeps its own cause',
    1210,
    factory => {
      const first = factory.runId();
      const second = factory.runId();
      const signIn: SessionFailureCause = {
        kind: 'sign-in-required',
        provider: 'Codex',
      };
      const limit: SessionFailureCause = {
        kind: 'usage-limit',
        provider: 'Codex',
        limitKind: 'account',
        resetsAt: factory.clock.minutesAhead(90),
      };
      return {
        session: completedConversation(
          factory,
          {
            status: 'failed',
            runId: second,
            error: 'You have hit your usage limit.',
            failureCause: limit,
          },
          [
            factory.operator(LOGIN_PROMPT, { runId: first, state: 'failed' }),
            factory.agent('', {
              runId: first,
              state: 'failed',
              failureCause: signIn,
            }),
            factory.operator('Try again now that I signed in.', {
              runId: second,
              state: 'failed',
            }),
            factory.agent('', {
              runId: second,
              state: 'failed',
              failureCause: limit,
            }),
          ],
        ),
      };
    },
  ),
  conversationScenario(
    'FC11',
    'Host offline while a run is open',
    1211,
    factory => ({
      session: runningConversation(factory),
      connected: false,
      computerName: 'build-vps',
    }),
  ),
];
