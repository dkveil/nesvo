import type { Meta, StoryObj } from '@storybook/react-vite';
import { ValuesSection } from '@/widgets/component-catalog/values';

const meta = {
  title: 'Catalog/Values',
  component: ValuesSection,
} satisfies Meta<typeof ValuesSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
