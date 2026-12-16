import { z } from 'zod';

export const MAX_APPROVAL_DETAIL_LENGTH = 100_000;

export const ApprovalKind = z.enum(['command', 'file-change', 'tool']);
export type ApprovalKind = z.infer<typeof ApprovalKind>;

export const ApprovalStatus = z.enum([
  'pending',
  'allowed',
  'declined',
  'withdrawn',
  'interrupted',
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatus>;

export const ApprovalDecision = z.enum(['allow', 'decline']);
export type ApprovalDecision = z.infer<typeof ApprovalDecision>;

export const Approval = z.object({
  id: z.string(),
  turnId: z.string(),
  kind: ApprovalKind,
  title: z.string().max(500),
  subject: z.string().max(8192),
  detail: z.string().max(MAX_APPROVAL_DETAIL_LENGTH),
  reason: z.string().max(4000).nullable(),
  status: ApprovalStatus,
  decidedAt: z.string().nullable(),
});
export type Approval = z.infer<typeof Approval>;

const Id = z.string().min(1).max(64);

export const DecideApprovalParams = z
  .object({
    sessionId: Id,
    turnId: Id,
    approvalId: Id,
    decision: ApprovalDecision,
  })
  .strict();
export type DecideApprovalParams = z.infer<typeof DecideApprovalParams>;

export const approvalMethods = {
  'approvals.decide': {
    params: DecideApprovalParams,
    result: z.object({ approval: Approval }),
  },
} as const;
