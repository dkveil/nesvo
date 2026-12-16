import type { Meta, StoryObj } from '@storybook/react-vite';
import { App } from '@/app';
import { withScenario } from '../fake-preload';

const meta = {
  title: 'Connection',
  component: App,
} satisfies Meta<typeof App>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Connecting: Story = {
  name: 'Connecting',
  parameters: withScenario({ connection: { status: 'starting' } }),
};

export const ConnectionError: Story = {
  name: 'Connection error',
  parameters: withScenario({
    connection: {
      status: 'unavailable',
      reason:
        'The host exited with code 1: the database at C:\\Users\\operator\\.nesvo-next\\nesvo.db is locked by another process.',
    },
  }),
};
