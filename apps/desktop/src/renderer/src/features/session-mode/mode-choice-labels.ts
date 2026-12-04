import { modeDescription, modeLabel, type Provider } from '@/entities/session';
import type { ModeChoice } from './mode-choices';

export const PLAN_LABEL = 'Plan';

export const choiceLabel = (provider: Provider, choice: ModeChoice) =>
  choice === 'plan' ? PLAN_LABEL : modeLabel(provider, choice);

export const choiceDescription = (provider: Provider, choice: ModeChoice) =>
  choice === 'plan'
    ? 'Plans first without changing files. You approve, correct or reject the plan before it runs.'
    : modeDescription(provider, choice);
