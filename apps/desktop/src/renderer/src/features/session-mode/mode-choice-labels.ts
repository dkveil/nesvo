import { modeDescription, modeLabel, type Provider } from '@/entities/session';
import type { ModeChoice } from './mode-choices';

export const PLAN_LABEL = 'Plan';

export const choiceLabel = (provider: Provider, choice: ModeChoice) =>
  choice === 'plan' ? PLAN_LABEL : modeLabel(provider, choice);

export const choiceDescription = (provider: Provider, choice: ModeChoice) =>
  choice === 'plan'
    ? 'Plans without changing files. Runs after you approve the plan.'
    : modeDescription(provider, choice);
