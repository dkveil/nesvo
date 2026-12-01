import type { Meta, StoryObj } from '@storybook/react-vite';
import { OverlaysSection } from '@/widgets/component-catalog/overlays';

const meta = {
  title: 'Catalog/Overlays',
  component: OverlaysSection,
} satisfies Meta<typeof OverlaysSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
