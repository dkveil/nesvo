import type { AllowScope, DecideSteeringInput } from '@nesvo/contracts';

export type ApprovalRuleCheck = {
  hostId: string;
  sessionId: string;
  runId: string;
  requestId: string;
  fingerprint: string;
  scope: AllowScope;
  pattern: string;
};

export type ValidateApprovalRule = (
  check: ApprovalRuleCheck,
) => Promise<string | null>;

export type DecideChildSteering = (
  input: DecideSteeringInput,
  hostId: string,
) => Promise<unknown>;

export const validateApprovalRuleInHost: ValidateApprovalRule = async ({
  hostId,
  ...rule
}) => {
  const result = await window.nesvo.claudeAutonomy(
    { action: 'validate-rule', ...rule },
    hostId,
  );
  return (
    result.validation?.error ??
    (result.validation ? null : 'Could not validate this pattern.')
  );
};

export const decideChildSteeringInHost: DecideChildSteering = (input, hostId) =>
  window.nesvo.decideChildSteering(input, hostId);
