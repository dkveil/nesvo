import type { Meta, StoryObj } from '@storybook/react-vite';
import { DomainSection } from '@/widgets/component-catalog/domain';

const meta = {
  title: 'Catalog/Domain',
  component: DomainSection,
} satisfies Meta<typeof DomainSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
