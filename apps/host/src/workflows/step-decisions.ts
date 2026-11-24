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

export const resolveWorkflowStepDecision = (
  _decision: WorkflowStepDecision,
): WorkflowStepDecisionAnswer => 'ask';

export type StepFullAccess = {
  enabled: () => boolean;
  granted: (sessionId: string) => boolean;
  allow: (sessionId: string, signal: AbortSignal) => Promise<void>;
};

export const FULL_ACCESS_SWITCH_REFUSAL =
  'Full access is off on this computer. Turn on Allow Full access mode in Settings to let this step use it.';
