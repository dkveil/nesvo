import type { Meta, StoryObj } from '@storybook/react-vite';
import { FoundationsSection } from '@/widgets/component-catalog/foundations';

const meta = {
  title: 'Catalog/Foundations',
  component: FoundationsSection,
} satisfies Meta<typeof FoundationsSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
