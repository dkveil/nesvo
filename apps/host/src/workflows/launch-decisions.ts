import type { SessionMode } from '@nesvo/contracts';
import { decideForSeam } from '../autonomy/seam';
import { permissionProject } from '../sessions/claude-autonomy';

export type LaunchDecisionRequest =
  | {
      category: 'workflow-launch';
      requestId: string;
      scope: {
        sessionId: string;
        workflow: string;
        folder: string;
        mode: SessionMode;
      };
      risk: 'read-only' | 'writable' | 'full-access';
    }
  | {
      category: 'launch-policy-change';
      scope: { key: 'workflows' };
      risk: 'authority';
    }
  | {
      category: 'launch-limit-change';
      scope: { key: 'limits' };
      risk: 'authority';
    };

export type LaunchDecision = 'ask' | 'allow';
export type LaunchDecisionResolver = (
  request: LaunchDecisionRequest,
) => LaunchDecision;

export const launchRisk = (
  mode: SessionMode,
): Extract<LaunchDecisionRequest, { category: 'workflow-launch' }>['risk'] =>
  mode === 'full-access'
    ? 'full-access'
    : mode === 'read-only'
      ? 'read-only'
      : 'writable';

export const resolveLaunchDecision: LaunchDecisionResolver = request => {
  if (request.category !== 'workflow-launch') return 'ask';
  const { scope, requestId } = request;
  let project: string;
  try {
    project = permissionProject(scope.folder);
  } catch {
    return 'ask';
  }
  return decideForSeam({
    category: request.category,
    key: `workflow-launch/${requestId}`,
    summary: `Approved the launch of ${scope.workflow}`,
    scope: { sessionId: scope.sessionId, workflow: scope.workflow, project },
    risk: request.risk === 'full-access' ? 'escalated' : 'normal',
  });
};
