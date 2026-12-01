import type { Meta, StoryObj } from '@storybook/react-vite';
import { FramesSection } from '@/widgets/component-catalog/frames';

const meta = {
  title: 'Catalog/Frames',
  component: FramesSection,
} satisfies Meta<typeof FramesSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
