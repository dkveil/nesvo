import type { Meta, StoryObj } from '@storybook/react-vite';
import { TypographySection } from '@/widgets/component-catalog/typography';

const meta = {
  title: 'Catalog/Text',
  component: TypographySection,
} satisfies Meta<typeof TypographySection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
