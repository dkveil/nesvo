import { providerModes } from '@/entities/session';
import type { ReviewDecisionProps } from '@/features/review-decision';
import type { StageActions } from '@/widgets/session-stages/use-stage-decisions';

const noop = () => undefined;

export const scenarioStageActions = (
  overrides: Partial<StageActions> = {},
): StageActions => ({
  isEnabled: () => true,
  modesFor: session => providerModes(session.provider, null),
  pending: {},
  errors: {},
  onPlan: noop,
  onAnswer: noop,
  ...overrides,
});

export const scenarioReviewDecisions = (
  overrides: Partial<ReviewDecisionProps> = {},
): ReviewDecisionProps => ({
  blockedReason: '',
  pending: {},
  decisionErrors: {},
  feedbacks: {},
  onFeedback: noop,
  onDecision: noop,
  ...overrides,
});
