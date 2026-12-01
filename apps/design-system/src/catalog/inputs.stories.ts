import type { Meta, StoryObj } from '@storybook/react-vite';
import { InputsSection } from '@/widgets/component-catalog/inputs';

const meta = {
  title: 'Catalog/Inputs',
  component: InputsSection,
} satisfies Meta<typeof InputsSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
