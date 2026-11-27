import { z } from 'zod';

const target = z.strictObject({
  repository: z.string().min(1).max(4096),
  branch: z.string().min(1).max(512),
});
export const branchLeaseSchema = target.extend({
  token: z.uuid(),
  owner: z.strictObject({
    kind: z.enum([
      'workflow',
      'session',
      'automation',
      'external-task',
      'manual',
    ]),
    id: z.string().min(1).max(200),
    label: z.string().min(1).max(200),
  }),
});
export const branchLeaseInputSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list') }),
  z.strictObject({
    action: z.literal('acquire'),
    directory: z.string().min(1).max(4096),
    branch: z.string().min(1).max(512),
    remote: z.string().min(1).max(200).default('origin'),
    sessionId: z.uuid().optional(),
  }),
  target.extend({ action: z.literal('release'), token: z.uuid() }),
  target.extend({ action: z.literal('takeover'), token: z.uuid() }),
]);
export type BranchLease = z.infer<typeof branchLeaseSchema>;
export type BranchLeaseInput = z.infer<typeof branchLeaseInputSchema>;
