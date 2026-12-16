import type { Message, Session } from '@nesvo/contracts-next';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { App } from '@/app';
import { withScenario, type PreloadScenario } from '../fake-preload';
import {
  HOST_SHUTDOWN_NOTICE,
  MARKDOWN_REPLY,
  STOPPED_NOTICE,
  agent,
  conversation,
  errorRow,
  notice,
  operator,
  tool,
} from '../fixtures/messages';
import { STATUS_SESSIONS, createSession } from '../fixtures/sessions';
import { clickButton, typeInto, waitForText } from '../play';

const meta = {
  title: 'Conversation',
  component: App,
} satisfies Meta<typeof App>;

export default meta;

type Story = StoryObj<typeof meta>;

const SESSION_ID = 'conversation';

const selected = (
  session: Partial<Session>,
  messages: Message[],
  extra: PreloadScenario = {},
) =>
  withScenario({
    sessions: [
      createSession({
        id: SESSION_ID,
        title: 'Retry the Claude Code status check',
        ...session,
      }),
      ...STATUS_SESSIONS,
    ],
    selectedSessionId: SESSION_ID,
    messages: { [SESSION_ID]: messages },
    ...extra,
  });

const REQUEST = 'Add a retry to the Claude Code status check.';

export const FirstReplyStreaming: Story = {
  name: 'First reply streaming',
  parameters: selected(
    { status: 'running' },
    conversation(SESSION_ID, [
      operator(REQUEST),
      agent('I will read the status check first, then', true),
    ]),
  ),
};

export const ToolRows: Story = {
  name: 'Reply with tool rows',
  parameters: selected(
    { status: 'running', mode: 'accept-edits' },
    conversation(SESSION_ID, [
      operator(REQUEST, 'accept-edits'),
      agent('I will look at the status check and its tests.'),
      tool(
        'Read',
        'apps/host-next/src/providers/claude/status.ts',
        'completed',
      ),
      tool('Grep', 'withRetry apps/host-next/src', 'completed'),
      tool(
        'Bash',
        'node --test apps/host-next/tests/providers.test.mjs',
        'failed',
      ),
      agent('One test failed because the fixture CLI is missing. Fixing it.'),
      tool('Edit', 'apps/host-next/tests/providers.test.mjs', 'running'),
    ]),
  ),
};

export const Markdown: Story = {
  name: 'Markdown',
  parameters: selected(
    {},
    conversation(SESSION_ID, [operator(REQUEST), agent(MARKDOWN_REPLY)]),
  ),
};

export const OperatorMultiline: Story = {
  name: 'Operator multi-line message',
  parameters: selected(
    {},
    conversation(SESSION_ID, [
      operator(
        'Please check three things:\n\n1. the status check retries once\n2. the error text stays the same\n3. the test covers the second attempt\n\nDo not touch the Codex adapter.',
      ),
      agent('All three hold. The Codex adapter is unchanged.'),
    ]),
  ),
};

export const ErrorRow: Story = {
  name: 'Error row',
  parameters: selected(
    { status: 'failed' },
    conversation(SESSION_ID, [
      operator(REQUEST),
      agent('Reading the status check.'),
      errorRow(
        'Claude Code needs you to sign in again. Run claude auth login, then send the message again.',
      ),
    ]),
  ),
};

export const NoticeStopped: Story = {
  name: 'Notice: stopped',
  parameters: selected(
    { status: 'stopped' },
    conversation(SESSION_ID, [
      operator(REQUEST),
      agent('Reading the status check and the'),
      notice(STOPPED_NOTICE),
    ]),
  ),
};

export const NoticeInterrupted: Story = {
  name: 'Notice: interrupted after restart',
  parameters: selected(
    { status: 'interrupted' },
    conversation(SESSION_ID, [
      operator(REQUEST),
      tool(
        'Read',
        'apps/host-next/src/providers/claude/status.ts',
        'completed',
      ),
      notice(HOST_SHUTDOWN_NOTICE),
    ]),
  ),
};

export const ModeChange: Story = {
  name: 'Mode change divider',
  parameters: selected(
    { mode: 'accept-edits' },
    conversation(SESSION_ID, [
      operator('Plan a retry for the status check.'),
      agent('Plan: wrap the version probe in `withRetry` and add one test.'),
      operator('Looks good, go ahead.', 'accept-edits'),
      tool(
        'Edit',
        'apps/host-next/src/providers/claude/status.ts',
        'completed',
      ),
      agent('Done. The probe retries once.'),
    ]),
  ),
};

const LONG_ENTRIES = Array.from({ length: 12 }, (_, index) => [
  operator(`Step ${index + 1}: check the next part of the status flow.`),
  tool(
    'Read',
    `apps/host-next/src/providers/part-${index + 1}.ts`,
    'completed',
  ),
  agent(
    `Part ${index + 1} looks fine. The error text is unchanged and the retry is covered by the existing test for this branch.`,
  ),
]).flat();

export const LongConversation: Story = {
  name: 'Long conversation (scroll)',
  parameters: selected({}, conversation(SESSION_ID, LONG_ENTRIES)),
};

export const StopDuringTurn: Story = {
  name: 'Stop visible during a running turn',
  parameters: selected(
    { status: 'running' },
    conversation(SESSION_ID, [
      operator(REQUEST),
      tool(
        'Bash',
        'node --test apps/host-next/tests/providers.test.mjs',
        'running',
      ),
    ]),
  ),
};

export const SendRefused: Story = {
  name: 'Send refused under the composer',
  parameters: selected(
    { status: 'running' },
    conversation(SESSION_ID, [
      operator(REQUEST),
      agent('Working on it.', true),
    ]),
    {
      failures: {
        'sessions.send': {
          code: 'turn_active',
          message:
            'This session is still working on the previous message. Wait for it to finish or use Stop.',
        },
      },
    },
  ),
  play: async ({ canvasElement }) => {
    await typeInto(canvasElement, 'Message', 'Also update the docs.');
    await clickButton(canvasElement, 'Send message');
    await waitForText(
      canvasElement,
      'This session is still working on the previous message. Wait for it to finish or use Stop.',
    );
  },
};
