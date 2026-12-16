import type { Approval, Session } from '@nesvo/contracts-next';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { App } from '@/app';
import { withScenario, type PreloadScenario } from '../fake-preload';
import {
  agent,
  approvalRow,
  conversation,
  createApproval,
  operator,
  tool,
} from '../fixtures/messages';
import {
  PROJECT_FOLDER,
  STATUS_SESSIONS,
  createSession,
} from '../fixtures/sessions';
import { clickButton, waitForText } from '../play';

const meta = {
  title: 'Approvals',
  component: App,
} satisfies Meta<typeof App>;

export default meta;

type Story = StoryObj<typeof meta>;

const SESSION_ID = 'approvals';

const CLAUDE_COMMAND = createApproval({
  id: 'claude-command',
  title: 'Run command',
  subject: 'bun run smoke:next',
  reason: 'Checks the built app after the change.',
});

const FILE_CHANGE = createApproval({
  id: 'file-change',
  kind: 'file-change',
  title: 'Edit file',
  subject: `${PROJECT_FOLDER}\\apps\\host-next\\src\\providers\\claude\\status.ts`,
  detail: [
    `${PROJECT_FOLDER}\\apps\\host-next\\src\\providers\\claude\\status.ts`,
    '',
    'Replace:',
    '  const version = await probeVersion(executable);',
    '',
    'With:',
    '  const version = await withRetry(() => probeVersion(executable));',
  ].join('\n'),
});

const CODEX_COMMAND = createApproval({
  id: 'codex-command',
  title: 'Run command',
  subject: 'git status --short',
  detail: `In ${PROJECT_FOLDER}\\apps\\host-next\n\ngit status --short`,
  reason: 'Check which files the edit touched.',
});

const pendingSession = (
  approvals: Approval[],
  session: Partial<Session> = {},
  extra: PreloadScenario = {},
) =>
  withScenario({
    sessions: [
      createSession({
        id: SESSION_ID,
        title: 'Run the smoke test after the build',
        status: 'running',
        mode: 'supervised',
        awaitingApproval: approvals.some(entry => entry.status === 'pending'),
        ...session,
      }),
      ...STATUS_SESSIONS,
    ],
    selectedSessionId: SESSION_ID,
    messages: {
      [SESSION_ID]: conversation(SESSION_ID, [
        operator('Build the app and run the smoke test.', 'supervised'),
        agent('I need to run the smoke test.'),
        ...approvals.map(approvalRow),
      ]),
    },
    ...extra,
  });

const finished = (status: Approval['status']) =>
  pendingSession([{ ...CLAUDE_COMMAND, status }], {
    status: status === 'interrupted' ? 'stopped' : 'completed',
  });

export const PendingCommand: Story = {
  name: 'Pending command (Claude Code)',
  parameters: pendingSession([CLAUDE_COMMAND]),
};

export const PendingFileChange: Story = {
  name: 'Pending file change',
  parameters: pendingSession([FILE_CHANGE]),
};

export const FileChangeDetails: Story = {
  name: 'Pending file change, diff details open',
  parameters: pendingSession([FILE_CHANGE]),
  play: async ({ canvasElement }) => {
    await clickButton(canvasElement, 'Details');
  },
};

export const PendingCodexCommand: Story = {
  name: 'Pending Codex command with folder',
  parameters: pendingSession([CODEX_COMMAND], {
    provider: 'codex',
    model: 'gpt-5.2-codex',
    effort: 'medium',
  }),
  play: async ({ canvasElement }) => {
    await clickButton(canvasElement, 'Details');
  },
};

export const Allowed: Story = {
  name: 'Allowed once',
  parameters: finished('allowed'),
};

export const Declined: Story = {
  name: 'Declined',
  parameters: finished('declined'),
};

export const Withdrawn: Story = {
  name: 'Withdrawn by the agent',
  parameters: finished('withdrawn'),
};

export const NotAnswered: Story = {
  name: 'Not answered: the turn ended',
  parameters: finished('interrupted'),
};

export const DecisionError: Story = {
  name: 'Decision error',
  parameters: pendingSession(
    [CLAUDE_COMMAND],
    {},
    {
      failures: {
        'approvals.decide': {
          code: 'approval_not_pending',
          message: 'This approval request is no longer active in this session.',
        },
      },
    },
  ),
  play: async ({ canvasElement }) => {
    await clickButton(canvasElement, 'Allow once');
    await waitForText(
      canvasElement,
      'This approval request is no longer active in this session.',
    );
  },
};

export const TwoInOneTurn: Story = {
  name: 'Two approvals in one turn',
  parameters: withScenario({
    sessions: [
      createSession({
        id: SESSION_ID,
        title: 'Run the smoke test after the build',
        status: 'running',
        mode: 'supervised',
        awaitingApproval: true,
      }),
      ...STATUS_SESSIONS,
    ],
    selectedSessionId: SESSION_ID,
    messages: {
      [SESSION_ID]: conversation(SESSION_ID, [
        operator('Fix the status check and run the tests.', 'supervised'),
        approvalRow({ ...FILE_CHANGE, status: 'allowed' }),
        tool(
          'Edit',
          'apps/host-next/src/providers/claude/status.ts',
          'completed',
        ),
        approvalRow({
          ...CLAUDE_COMMAND,
          id: 'second-command',
          subject: 'node --test apps/host-next/tests/providers.test.mjs',
          detail: 'node --test apps/host-next/tests/providers.test.mjs',
          reason: null,
        }),
      ]),
    },
  }),
};
