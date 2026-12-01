import type { Meta, StoryObj } from '@storybook/react-vite';
import { CompositesSection } from '@/widgets/component-catalog/composites';

const meta = {
  title: 'Catalog/Composites',
  component: CompositesSection,
} satisfies Meta<typeof CompositesSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
