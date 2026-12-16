import type { createApprovalService } from '../sessions/approval-service.ts';
import type { DomainRouter } from './router.ts';

export const approvalRouter = (
  approvals: ReturnType<typeof createApprovalService>,
): DomainRouter => ({
  domain: 'approvals',
  handlers: {
    'approvals.decide': async params => approvals.decide(params),
  },
});
