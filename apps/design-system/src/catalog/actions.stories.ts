import type { Meta, StoryObj } from '@storybook/react-vite';
import { ActionsSection } from '@/widgets/component-catalog/actions';

const meta = {
  title: 'Catalog/Actions',
  component: ActionsSection,
} satisfies Meta<typeof ActionsSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
