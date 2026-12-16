import {
  HostRequestError,
  type DecideApprovalParams,
  type Message,
} from '@nesvo/contracts-next';
import type { ApprovalStore } from './approval-store.ts';
import type { SessionStore } from './store.ts';
import type { createTurnRunner } from './turn-runner.ts';

export const APPROVAL_MISMATCH =
  'This decision does not match a request in this session and turn.';
export const APPROVAL_NOT_PENDING =
  'This approval request is no longer active in this session.';

export const createApprovalService = (
  store: SessionStore,
  approvals: ApprovalStore,
  runner: ReturnType<typeof createTurnRunner>,
) => ({
  decide: (params: DecideApprovalParams) => {
    const approval = approvals.get(params.approvalId);
    if (
      !approval ||
      approval.sessionId !== params.sessionId ||
      approval.turnId !== params.turnId
    )
      throw new HostRequestError('approval_mismatch', APPROVAL_MISMATCH);
    const turn = runner.activeTurn(params.sessionId);
    if (
      approval.status !== 'pending' ||
      !turn?.running ||
      turn.turnId !== approval.turnId
    )
      throw new HostRequestError('approval_not_pending', APPROVAL_NOT_PENDING);
    try {
      turn.running.decide(approval.providerRequestId, params.decision);
    } catch {
      throw new HostRequestError('approval_not_pending', APPROVAL_NOT_PENDING);
    }
    const message: Message = approvals.resolve(
      approval.id,
      params.decision === 'allow' ? 'allowed' : 'declined',
    );
    runner.emitMessage(message);
    runner.emitSession(store.requireSession(params.sessionId));
    if (!message.approval) throw new Error('The approval row is missing.');
    return { approval: message.approval };
  },
});
