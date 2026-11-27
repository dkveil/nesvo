import type { Approval } from '@nesvo/contracts';

export const approvalOffersAlways = (approval: Approval) =>
  !!approval.fingerprint &&
  (approval.automation
    ? !!approval.automation.rule || approval.automation.settings.length > 0
    : !!approval.allowPattern);
