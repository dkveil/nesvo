import type { Meta, StoryObj } from '@storybook/react-vite';
import { App } from '@/app';
import { withScenario } from '../fake-preload';
import { STATUS_SESSIONS } from '../fixtures/sessions';
import { chooseOption } from '../play';

const meta = {
  title: 'Full access dialogs',
  component: App,
  play: async ({ canvasElement }) => {
    await chooseOption(canvasElement, 'Mode', 'Full access');
  },
} satisfies Meta<typeof App>;

export default meta;

type Story = StoryObj<typeof meta>;

export const EnableHostSwitch: Story = {
  name: 'Enable the host switch',
  parameters: withScenario({
    sessions: STATUS_SESSIONS,
    fullAccessEnabled: false,
  }),
};

export const ConfirmSession: Story = {
  name: 'Confirm the session',
  parameters: withScenario({
    sessions: STATUS_SESSIONS,
    fullAccessEnabled: true,
  }),
};
