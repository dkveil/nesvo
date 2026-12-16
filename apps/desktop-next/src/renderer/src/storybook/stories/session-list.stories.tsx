import type { Meta, StoryObj } from '@storybook/react-vite';
import { App } from '@/app';
import { withScenario } from '../fake-preload';
import { agent, conversation, operator } from '../fixtures/messages';
import {
  FULL_ACCESS_SESSION,
  LONG_TITLE_SESSION,
  MANY_SESSIONS,
  NEEDS_YOU_SESSION,
  STATUS_SESSIONS,
} from '../fixtures/sessions';

const meta = {
  title: 'Session list',
  component: App,
} satisfies Meta<typeof App>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  name: 'Empty',
  parameters: withScenario({ sessions: [] }),
};

export const MixedStatuses: Story = {
  name: 'Mixed statuses',
  parameters: withScenario({ sessions: STATUS_SESSIONS }),
};

export const NeedsYou: Story = {
  name: 'Needs you',
  parameters: withScenario({
    sessions: [NEEDS_YOU_SESSION, ...STATUS_SESSIONS],
  }),
};

export const FullAccessRow: Story = {
  name: 'Full access row',
  parameters: withScenario({
    sessions: [FULL_ACCESS_SESSION, ...STATUS_SESSIONS],
  }),
};

export const SelectedRow: Story = {
  name: 'Selected row',
  parameters: withScenario({
    sessions: STATUS_SESSIONS,
    selectedSessionId: 'done',
    messages: {
      done: conversation('done', [
        operator('How are approvals stored?'),
        agent(
          'Each approval is a conversation message of kind `approval` with its own row in the `approvals` table.',
        ),
      ]),
    },
  }),
};

export const LongTitle: Story = {
  name: 'Long title truncation',
  parameters: withScenario({
    sessions: [LONG_TITLE_SESSION, ...STATUS_SESSIONS],
    selectedSessionId: LONG_TITLE_SESSION.id,
    messages: {
      [LONG_TITLE_SESSION.id]: conversation(LONG_TITLE_SESSION.id, [
        operator(LONG_TITLE_SESSION.title),
        agent(
          'The policy differs only when the thread was started before the mode change.',
        ),
      ]),
    },
  }),
};

export const ManySessions: Story = {
  name: 'Many sessions (scroll)',
  parameters: withScenario({ sessions: MANY_SESSIONS }),
};
