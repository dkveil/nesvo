export type WorkflowStepDecision = {
  category: 'step-full-access';
  scope: {
    runId: string;
    workflow: string;
    step: string;
    sessionId: string;
    directory: string;
  };
  risk: 'high';
};

export type WorkflowStepDecisionAnswer = 'ask' | 'allow';

const STEP_DECISION_ANSWERS: Record<
  WorkflowStepDecision['category'],
  WorkflowStepDecisionAnswer
> = { 'step-full-access': 'ask' };

export const resolveWorkflowStepDecision = (
  decision: WorkflowStepDecision,
): WorkflowStepDecisionAnswer => STEP_DECISION_ANSWERS[decision.category];

export type StepFullAccess = {
  enabled: () => boolean;
  granted: (sessionId: string) => boolean;
  allow: (sessionId: string, signal: AbortSignal) => Promise<void>;
};

export const FULL_ACCESS_SWITCH_REFUSAL =
  'Full access is off on this computer. Turn on Allow Full access mode in Settings to let this step use it.';
