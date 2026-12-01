import type { Meta, StoryObj } from '@storybook/react-vite';
import { FeedbackSection } from '@/widgets/component-catalog/feedback';

const meta = {
  title: 'Catalog/Feedback',
  component: FeedbackSection,
} satisfies Meta<typeof FeedbackSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
