import { ContextMeter } from '@/features/conversation-context/context-meter';
import { FullAccessDialog } from '@/features/session-mode/full-access-dialog';
import type { Scenario } from '../scenario';
import { buildProviderStates } from '../fixtures/provider-states';
import { ownerActor } from '../fixtures/decisions';
import { press, query, waitFor } from '../scenario-play';
import {
  completedConversation,
  LOGIN_PROMPT,
  runningConversation,
} from './chat-sessions';
import { conversationScenario } from './conversation-scenario';
import { DialogHarness } from '../session-list/dialog-harness';

const openMode = async (root: HTMLElement) => {
  press(await waitFor(() => query(root, 'button[aria-label="Mode"]')));
};

const openModel = async (root: HTMLElement) => {
  press(await waitFor(() => query(root, 'button[aria-label="Change model"]')));
};

const noop = () => undefined;

const cycleWithShiftTab = async (root: HTMLElement) => {
  const editor = await waitFor(() => query(root, '[role="textbox"]'));
  editor?.focus();
  editor?.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    }),
  );
};

const PLAN_TEXT = [
  '1. Validate the email field on blur.',
  '2. Add tests for the error state.',
].join(String.fromCharCode(10));

const claudeSession = {
  provider: 'Claude Code',
  model: 'sonnet',
  mode: 'accept-edits',
} as const;

export const modeScenarios: Scenario[] = [
  conversationScenario(
    'M01a',
    'Permission modes for Codex',
    501,
    factory => ({ session: completedConversation(factory) }),
    { play: openMode },
  ),
  conversationScenario(
    'M01b',
    'Permission modes for Claude Code',
    502,
    factory => ({
      session: completedConversation(factory, {
        provider: 'Claude Code',
        model: 'sonnet',
        mode: 'accept-edits',
      }),
    }),
    { play: openMode },
  ),
  conversationScenario(
    'M02',
    'Pending mode applies next turn',
    503,
    factory => ({
      session: completedConversation(factory),
      pendingMode: 'supervised',
    }),
  ),
  conversationScenario(
    'M03a',
    'Mode locked for a worker',
    504,
    factory => ({
      session: completedConversation(factory, { role: 'worker' }),
    }),
    { play: openMode },
  ),
  conversationScenario(
    'M03b',
    'Mode locked on an older host',
    505,
    factory => ({
      session: completedConversation(factory),
      canChangeMode: false,
    }),
  ),
  conversationScenario(
    'M04',
    'Mode refusal reported by the provider',
    506,
    factory => ({
      session: completedConversation(factory, {
        provider: 'Claude Code',
        model: 'sonnet',
      }),
      modes: ['read-only', 'accept-edits'],
    }),
    { play: openMode },
  ),
  conversationScenario(
    'M05',
    'Shift+Tab cycles the mode with a notice',
    507,
    factory => ({ session: completedConversation(factory) }),
    { play: cycleWithShiftTab },
  ),
  conversationScenario(
    'M05c',
    'Shift+Tab cycles Claude Code from Plan to Supervised',
    512,
    factory => ({
      session: completedConversation(factory, claudeSession),
      pendingMode: 'plan',
    }),
    { play: cycleWithShiftTab },
  ),
  conversationScenario(
    'M05d',
    'Plan selected for the next turn',
    513,
    factory => ({
      session: completedConversation(factory, claudeSession),
      pendingMode: 'plan',
    }),
    { play: openMode },
  ),
  conversationScenario(
    'M05e',
    'Plan unavailable on an older host',
    514,
    factory => ({
      session: completedConversation(factory, claudeSession),
      canPlan: false,
    }),
    { play: openMode },
  ),
  conversationScenario(
    'M05f',
    'Mode changed to Plan divider in an existing session',
    515,
    factory => {
      const first = factory.runId();
      const second = factory.runId();
      const planId = factory.id();
      return {
        session: completedConversation(
          factory,
          {
            ...claudeSession,
            mode: 'read-only',
            stageRecords: [
              {
                id: factory.id(),
                at: factory.clock.minutesAgo(9),
                kind: 'plan',
                planId,
                runId: second,
                round: 0,
                text: PLAN_TEXT,
              },
            ],
            plan: {
              id: planId,
              status: 'plan-ready',
              round: 0,
              targetMode: 'accept-edits',
              text: PLAN_TEXT,
              runId: second,
              readyAt: factory.clock.minutesAgo(9),
            },
          },
          [
            factory.operator('Explain the form.', {
              runId: first,
              mode: 'accept-edits',
              createdAt: factory.clock.minutesAgo(30),
            }),
            factory.agent('It validates on change.', {
              runId: first,
              mode: 'accept-edits',
              createdAt: factory.clock.minutesAgo(29),
            }),
            factory.operator(LOGIN_PROMPT, {
              runId: second,
              mode: 'read-only',
              createdAt: factory.clock.minutesAgo(10),
            }),
            factory.agent(PLAN_TEXT, {
              runId: second,
              mode: 'read-only',
              createdAt: factory.clock.minutesAgo(9),
            }),
          ],
        ),
      };
    },
  ),
  conversationScenario(
    'M05b',
    'Plan stage shows Plan as the mode',
    511,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(
          factory,
          {
            provider: 'Claude Code',
            model: 'sonnet',
            runId,
            plan: {
              id: factory.id(),
              status: 'planning',
              round: 0,
              targetMode: 'accept-edits',
              text: null,
              runId,
              readyAt: null,
            },
          },
          [factory.operator(LOGIN_PROMPT, { runId })],
        ),
      };
    },
    { play: openMode },
  ),
  conversationScenario(
    'M06a',
    'Full access mode with badge',
    508,
    factory => ({
      session: completedConversation(factory, {
        provider: 'Claude Code',
        model: 'sonnet',
        mode: 'full-access',
      }),
      modes: ['read-only', 'accept-edits', 'auto', 'full-access'],
    }),
    { play: openMode },
  ),
  {
    id: 'M06b',
    name: 'Full access confirmation dialog',
    overlay: true,
    render: () => (
      <DialogHarness
        render={close => (
          <FullAccessDialog
            directory="C:/Users/dev/projects/atlas-web"
            provider="Claude Code"
            onConfirm={async () => undefined}
            onClose={close}
          />
        )}
      />
    ),
  },
  conversationScenario('M07', 'Mode changed divider', 509, factory => {
    const first = factory.runId();
    const second = factory.runId();
    return {
      session: completedConversation(
        factory,
        {
          mode: 'supervised',
          stageRecords: [
            {
              id: factory.id(),
              at: factory.clock.minutesAgo(20),
              kind: 'mode-change',
              from: 'read-only',
              to: 'supervised',
              by: ownerActor,
            },
          ],
        },
        [
          factory.operator('Explain the form.', {
            runId: first,
            mode: 'read-only',
            createdAt: factory.clock.minutesAgo(30),
          }),
          factory.agent('It validates on change.', {
            runId: first,
            mode: 'read-only',
            createdAt: factory.clock.minutesAgo(29),
          }),
          factory.operator(LOGIN_PROMPT, {
            runId: second,
            mode: 'supervised',
            createdAt: factory.clock.minutesAgo(10),
          }),
          factory.agent('Fixed.', {
            runId: second,
            mode: 'supervised',
            createdAt: factory.clock.minutesAgo(9),
          }),
        ],
      ),
    };
  }),
  conversationScenario('M08', 'Allow rule added divider', 510, factory => {
    const session = completedConversation(factory, {
      provider: 'Claude Code',
      model: 'sonnet',
      mode: 'accept-edits',
    });
    return {
      session: {
        ...session,
        stageRecords: [
          {
            id: factory.id(),
            at: factory.clock.minutesAgo(3),
            kind: 'allow-rule',
            rule: {
              id: factory.id(),
              sessionId: session.id,
              scope: 'session',
              directory: session.directory,
              tool: 'Bash',
              pattern: 'bun test:*',
              createdAt: factory.clock.minutesAgo(3),
            },
          },
        ],
      },
    };
  }),
  conversationScenario(
    'MD1',
    'Model picker with effort column',
    521,
    factory => ({ session: completedConversation(factory) }),
    { play: openModel, height: 720 },
  ),
  conversationScenario(
    'MD2',
    'Pending model applies next turn',
    522,
    factory => ({
      session: completedConversation(factory),
      pendingSelection: { model: 'gpt-5.5-mini', effort: null },
    }),
  ),
  conversationScenario(
    'MD3',
    'Model and effort changed dividers',
    523,
    factory => {
      const first = factory.runId();
      const second = factory.runId();
      const third = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Explain the form.', {
            runId: first,
            model: 'gpt-5.5-mini',
            effort: 'low',
          }),
          factory.agent('It validates on change.', { runId: first }),
          factory.operator(LOGIN_PROMPT, {
            runId: second,
            model: 'gpt-5.5',
            effort: 'low',
          }),
          factory.agent('Fixed.', { runId: second }),
          factory.operator('Add a test.', {
            runId: third,
            model: 'gpt-5.5',
            effort: 'high',
          }),
          factory.agent('Added.', { runId: third }),
        ]),
      };
    },
  ),
  conversationScenario('MD4', 'MCP servers changed divider', 524, factory => {
    const first = factory.runId();
    const second = factory.runId();
    return {
      session: completedConversation(factory, {}, [
        factory.operator('Explain the form.', {
          runId: first,
          mcp: { servers: [], hooks: false },
        }),
        factory.agent('It validates on change.', { runId: first }),
        factory.operator('Open a pull request.', {
          runId: second,
          mcp: { servers: ['user:github'], hooks: true },
        }),
        factory.agent('Opened.', { runId: second }),
      ]),
    };
  }),
  conversationScenario(
    'MD5',
    'Context meter suggests compaction',
    525,
    (factory, context) => {
      const session = completedConversation(factory, {
        provider: 'Claude Code',
        model: 'sonnet',
        context: {
          usedTokens: 182_000,
          windowTokens: 200_000,
          reportedAt: context.clock.minutesAgo(1),
        },
      });
      return {
        session,
        contextMeter: (
          <ContextMeter
            context={session.context}
            provider={session.provider}
            compact={{ disabled: false, run: noop }}
          />
        ),
      };
    },
  ),
  conversationScenario(
    'MD6',
    'Conversation compacted and session restarted dividers',
    526,
    factory => {
      const session = completedConversation(factory, {}, [
        ...factory.exchange('Explain the form.', 'It validates.', {
          minutesAgo: 40,
        }),
        ...factory.exchange(LOGIN_PROMPT, 'Fixed.', { minutesAgo: 20 }),
        ...factory.exchange('Add a test.', 'Added.', { minutesAgo: 10 }),
      ]);
      return {
        session: {
          ...session,
          compactions: [
            { index: 2, at: factory.clock.minutesAgo(25), instructions: true },
          ],
          providerThreadStarts: [4],
        },
      };
    },
  ),
  conversationScenario(
    'MD1b',
    'Model picker while the provider status loads',
    527,
    (factory, context) => ({
      session: runningConversation(factory),
      statuses: buildProviderStates(context.clock, {
        Codex: { loading: true, error: '', status: null },
      }),
    }),
    { play: openModel },
  ),
];
