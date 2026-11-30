import { z } from 'zod';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const untrustedText = z.string().max(400);

export const configurationPendingDecisionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('inbox-item'),
    itemId: z.uuid(),
    sessionId: z.uuid().nullable(),
    title: untrustedText,
    decisions: z
      .array(z.enum(['approve', 'decline', 'answer', 'dismiss']))
      .max(4),
    options: z.array(untrustedText).max(8),
    createdAt: z.iso.datetime(),
  }),
  z.strictObject({
    kind: z.literal('operation-approval'),
    sessionId: z.uuid(),
    runId: z.uuid(),
    requestId: z.string().min(1).max(200),
    fingerprint: hash.nullable(),
    sessionTitle: untrustedText,
    summary: untrustedText,
  }),
]);
export type ConfigurationPendingDecision = z.infer<
  typeof configurationPendingDecisionSchema
>;

export const configurationDecisionAnswerSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('workflow-gate'),
    actionId: z.uuid(),
    runId: z.uuid(),
    stepId: z.uuid(),
    decision: z.enum(['accept', 'reject', 'fix']),
  }),
  z
    .strictObject({
      kind: z.literal('inbox-item'),
      actionId: z.uuid(),
      itemId: z.uuid(),
      decision: z.enum(['approve', 'decline', 'answer', 'dismiss']),
      option: z.string().trim().min(1).max(400).optional(),
    })
    .refine(value => value.decision !== 'answer' || !!value.option, {
      message: 'Choose an option to answer.',
      path: ['option'],
    }),
  z.strictObject({
    kind: z.literal('operation-approval'),
    actionId: z.uuid(),
    sessionId: z.uuid(),
    runId: z.uuid(),
    requestId: z.string().min(1).max(200),
    fingerprint: hash.optional(),
    decision: z.enum(['accept', 'decline']),
  }),
]);
export type ConfigurationDecisionAnswer = z.infer<
  typeof configurationDecisionAnswerSchema
>;

export const configurationDecisionReceiptSchema = z.strictObject({
  actionId: z.uuid(),
  kind: z.enum(['inbox-item', 'operation-approval']),
  subject: z.string().min(1).max(300),
  answer: z.string().min(1).max(400),
  deviceId: z.uuid(),
  deviceName: z.string().min(1).max(64),
  decidedAt: z.iso.datetime(),
});
export type ConfigurationDecisionReceipt = z.infer<
  typeof configurationDecisionReceiptSchema
>;
