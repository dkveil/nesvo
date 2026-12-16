import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Composer } from '@/features/conversation/composer';
import { ModePicker } from '@/features/modes/mode-picker';
import { CLAUDE_MODES, CODEX_MODES } from '../fixtures/providers';
import { openSelect } from '../play';

const ignore = () => undefined;

const meta = {
  title: 'Mode picker',
  component: ModePicker,
  args: {
    provider: 'claude',
    modes: CLAUDE_MODES,
    value: 'read-only',
    onChange: fn(),
  },
  render: args => (
    <div className="mx-auto w-full max-w-(--conversation-max-width) px-5 pt-24">
      <Composer
        value=""
        onChange={ignore}
        onSend={ignore}
        canSend={false}
        toolbar={<ModePicker {...args} />}
      />
    </div>
  ),
} satisfies Meta<typeof ModePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

const open: Story['play'] = async ({ canvasElement }) => {
  await openSelect(canvasElement, 'Mode');
};

export const Closed: Story = {
  name: 'Closed (Claude Code, Plan)',
};

export const ClaudeAllModes: Story = {
  name: 'Claude Code, all modes',
  play: open,
};

export const ClaudeWithoutSupervised: Story = {
  name: 'Claude Code without Supervised',
  args: { modes: CLAUDE_MODES.filter(mode => mode !== 'supervised') },
  play: open,
};

export const CodexWithoutFullAccess: Story = {
  name: 'Codex without Full access',
  args: { provider: 'codex', modes: CODEX_MODES },
  play: open,
};

export const CodexWithFullAccess: Story = {
  name: 'Codex with Full access',
  args: { provider: 'codex', modes: [...CODEX_MODES, 'full-access'] },
  play: open,
};

export const OpenState: Story = {
  name: 'Open with Accept edits selected',
  args: { value: 'accept-edits' },
  play: open,
};

export const FullAccessChip: Story = {
  name: 'Full access selected chip',
  args: { value: 'full-access' },
};
