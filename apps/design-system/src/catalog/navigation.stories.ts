import type { Meta, StoryObj } from '@storybook/react-vite';
import { NavigationSection } from '@/widgets/component-catalog/navigation';

const meta = {
  title: 'Catalog/Lists',
  component: NavigationSection,
} satisfies Meta<typeof NavigationSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
