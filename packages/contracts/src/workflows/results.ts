import { z } from 'zod';
import { checkEvidenceSchema } from './checks';
import { ruleEntryCitationSchema } from '../rule-entries';
import { providerSchema } from '../sessions';
import { workflowChildQueueSchema } from './children';
import { stepNameSchema, stepPhaseSchema, stepTypeSchema } from './definitions';

export const stepResultLimits = {
  summary: 4000,
  evidence: 32,
  evidenceLabel: 120,
  evidencePath: 1024,
  evidenceText: 4000,
  evidenceUrl: 2048,
  outputs: 16,
  outputKey: 64,
  outputValue: 4000,
  note: 800,
  notes: 4,
  attempts: 50,
  attemptSummary: 2000,
  attemptFindings: 8,
  agentSummary: 2000,
  agentEvidence: 32,
  agentReference: 400,
  agentNote: 1000,
  agentOutputs: 8,
} as const;

export const STEP_OUTPUT_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]*$/;

export const stepVerdictSchema = z.enum([
  'pass',
  'fail',
  'blocked',
  'done',
  'error',
]);

const GATE_VERDICTS: readonly StepVerdict[] = ['pass', 'fail', 'blocked'];
const ACTION_VERDICTS: readonly StepVerdict[] = ['done', 'error', 'blocked'];

export const evidenceSchema = z
  .strictObject({
    rule: ruleEntryCitationSchema.nullable().optional(),
    kind: z.enum(['log', 'text', 'file', 'screenshot', 'link', 'steps']),
    label: z.string().min(1).max(stepResultLimits.evidenceLabel),
    path: z.string().min(1).max(stepResultLimits.evidencePath).nullable(),
    text: z.string().min(1).max(stepResultLimits.evidenceText).nullable(),
    url: z.string().min(1).max(stepResultLimits.evidenceUrl).nullable(),
  })
  .refine(
    value => value.path !== null || value.text !== null || value.url !== null,
    'Evidence needs a path, text or link.',
  );

const outputsSchema = (count: number, value: number) =>
  z
    .record(
      z.string().max(stepResultLimits.outputKey).regex(STEP_OUTPUT_KEY_PATTERN),
      z.string().max(value),
    )
    .refine(
      outputs => Object.keys(outputs).length <= count,
      `Return at most ${count} outputs.`,
    );

export const stepCostSchema = z.strictObject({
  usd: z.number().nonnegative().nullable(),
  inputTokens: z.number().int().nonnegative().nullable(),
  outputTokens: z.number().int().nonnegative().nullable(),
  provider: providerSchema.nullable(),
});

export const stepAttemptSchema = z.strictObject({
  attempt: z.number().int().positive().max(stepResultLimits.attempts),
  status: z.enum(['accepted', 'refused']),
  summary: z.string().max(stepResultLimits.attemptSummary),
  findings: z.array(evidenceSchema).max(stepResultLimits.attemptFindings),
});

export const stepResultSchema = z
  .strictObject({
    name: stepNameSchema,
    type: stepTypeSchema,
    phase: stepPhaseSchema,
    status: stepVerdictSchema,
    summary: z.string().max(stepResultLimits.summary),
    evidence: z.array(evidenceSchema).max(stepResultLimits.evidence),
    outputs: outputsSchema(
      stepResultLimits.outputs,
      stepResultLimits.outputValue,
    ),
    items: workflowChildQueueSchema.optional(),
    notes: z
      .array(z.string().min(1).max(stepResultLimits.note))
      .max(stepResultLimits.notes)
      .optional(),
    attempts: z
      .array(stepAttemptSchema)
      .max(stepResultLimits.attempts)
      .optional(),
    check: checkEvidenceSchema.optional(),
    startedAt: z.iso.datetime(),
    finishedAt: z.iso.datetime(),
    durationMs: z.number().int().nonnegative(),
    cost: stepCostSchema,
    attempt: z.number().int().positive(),
  })
  .refine(
    value =>
      (value.type === 'action' ? ACTION_VERDICTS : GATE_VERDICTS).includes(
        value.status,
      ),
    {
      path: ['status'],
      message:
        'Gates report pass, fail or blocked; actions report done, error or blocked.',
    },
  );

export const agentVerdictSchema = z.strictObject({
  status: z.enum(['pass', 'fail', 'blocked']),
  summary: z.string().min(1).max(stepResultLimits.agentSummary),
  evidence: z
    .array(
      z.strictObject({
        reference: z.string().min(1).max(stepResultLimits.agentReference),
        note: z.string().max(stepResultLimits.agentNote),
        rule: ruleEntryCitationSchema.nullable().optional(),
      }),
    )
    .min(1)
    .max(stepResultLimits.agentEvidence),
  outputs: outputsSchema(
    stepResultLimits.agentOutputs,
    stepResultLimits.outputValue,
  ).optional(),
});

export const agentVerdictJsonSchema = () =>
  z.toJSONSchema(agentVerdictSchema, { io: 'input' });

export type StepVerdict = z.infer<typeof stepVerdictSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
export type StepCost = z.infer<typeof stepCostSchema>;
export type StepResult = z.infer<typeof stepResultSchema>;
export type StepAttempt = z.infer<typeof stepAttemptSchema>;
export type AgentVerdict = z.infer<typeof agentVerdictSchema>;
