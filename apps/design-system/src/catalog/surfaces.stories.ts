import type { Meta, StoryObj } from '@storybook/react-vite';
import { SurfacesSection } from '@/widgets/component-catalog/surfaces';

const meta = {
  title: 'Catalog/Surfaces',
  component: SurfacesSection,
} satisfies Meta<typeof SurfacesSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
