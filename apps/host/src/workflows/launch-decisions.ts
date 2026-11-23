import type { SessionMode } from '@nesvo/contracts';

export type LaunchDecisionRequest =
  | {
      category: 'workflow-launch';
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

export const resolveLaunchDecision: LaunchDecisionResolver = () => 'ask';
