import { runForSeam } from '../autonomy/seam';
import { permissionProject } from '../sessions/claude-autonomy';

export type WorkflowStepDecision = {
  category: 'step-full-access';
  scope: {
    runId: string;
    workflow: string;
    step: string;
    stepId: string;
    sessionId: string;
    directory: string;
  };
  risk: 'high';
};

export async function confirmStepFullAccess(
  decision: WorkflowStepDecision,
  action: () => Promise<void>,
) {
  const { runId, workflow, step, stepId, sessionId, directory } = decision.scope;
  let failure: string | null = null;
  const result = await runForSeam({
    category: decision.category,
    key: `step-full-access/${runId}/${stepId}/${sessionId}`,
    summary: `Approved Full access for ${step}`,
    scope: { sessionId, workflow, project: permissionProject(directory) },
    risk: 'escalated',
  }, async () => {
    try {
      await action();
      return null;
    } catch (error) {
      failure = error instanceof Error ? error.message : 'Full access could not be confirmed.';
      return failure;
    }
  });
  if (result === 'failed')
    throw new Error(failure ?? 'Full access could not be confirmed.');
  return result === 'allow';
}

export type StepFullAccess = {
  enabled: () => boolean;
  granted: (sessionId: string) => boolean;
  allow: (sessionId: string, signal: AbortSignal, current: () => boolean) => Promise<void>;
};

export const FULL_ACCESS_SWITCH_REFUSAL =
  'Full access is off on this computer. Turn on Allow Full access mode in Settings to let this step use it.';
