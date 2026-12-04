import { claudeStatusSchema, codexStatusSchema } from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import type { FixtureClock } from './fixture-clock';

const efforts = [
  { id: 'low', description: 'Fastest responses.' },
  { id: 'medium', description: 'Balanced.' },
  { id: 'high', description: 'Deeper reasoning.' },
];

export const buildProviderStates = (
  clock: FixtureClock,
  overrides: Partial<ProviderStates> = {},
): ProviderStates => ({
  'Claude Code': {
    loading: false,
    error: '',
    status: claudeStatusSchema.parse({
      status: 'ready',
      version: '2.4.1',
      detail: null,
      modelsCheckedAt: clock.minutesAgo(5),
      defaultModel: 'sonnet',
      models: [
        {
          id: 'sonnet',
          label: 'Sonnet',
          effortOptions: efforts,
          defaultEffort: 'medium',
          defaultEffortSource: 'reported',
        },
        { id: 'opus', label: 'Opus', effortOptions: efforts },
        { id: 'haiku', label: 'Haiku' },
      ],
      effort: { status: 'per-model' },
      modes: ['read-only', 'supervised', 'accept-edits', 'auto'],
      modeRefusals: {
        auto: 'Auto needs Claude Code 2.5 or later on this computer.',
      },
      images: { status: 'supported' },
      efforts,
      browser: { status: 'supported' },
    }),
  },
  Codex: {
    loading: false,
    error: '',
    status: codexStatusSchema.parse({
      status: 'ready',
      version: '0.98.0',
      detail: null,
      modelsCheckedAt: clock.minutesAgo(5),
      defaultModel: 'gpt-5.5',
      models: [
        {
          id: 'gpt-5.5',
          label: 'GPT-5.5',
          efforts: { options: efforts, defaultEffort: 'medium' },
          images: true,
        },
        { id: 'gpt-5.5-mini', label: 'GPT-5.5 mini', efforts: null },
      ],
      effort: { status: 'per-model' },
      modes: ['read-only', 'supervised'],
      images: { status: 'supported' },
    }),
  },
  ...overrides,
});
