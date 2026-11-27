import { z } from 'zod';
import {
  decideScheduledJobStartSchema,
  listScheduledJobRunsSchema,
  listScheduledJobsSchema,
  runScheduledJobNowSchema,
} from './scheduled-jobs';
import { decideSessionPlanSchema } from './session-control';
import { decideDelegationSchema, decideWorkerPlanSchema } from './sessions';
import {
  decideWorkflowGateSchema,
  getWorkflowRunSchema,
  listWorkflowRunsSchema,
  startWorkflowTaskSchema,
} from './workflows/commands';

const actionId = z.uuid();
const revision = z.number().int().positive();
const operation = <
  const Name extends string,
  const Shape extends z.ZodRawShape,
>(
  kind: Name,
  shape: Shape,
) => z.strictObject({ ...shape, kind: z.literal(kind) });

export const runtimeOperationSchemas = {
  'branch-lease-list': operation('branch-lease-list', {
    input: z.strictObject({}),
  }),
  'workflow-list': operation('workflow-list', {
    input: listWorkflowRunsSchema,
  }),
  'workflow-get': operation('workflow-get', {
    input: getWorkflowRunSchema.extend({
      offset: z.number().int().nonnegative().default(0),
      limit: z.number().int().min(1).max(8).default(8),
    }),
  }),
  'workflow-start': operation('workflow-start', {
    actionId,
    input: startWorkflowTaskSchema,
  }),
  'workflow-stop': operation('workflow-stop', {
    actionId,
    revision,
    input: getWorkflowRunSchema,
  }),
  'workflow-gate': operation('workflow-gate', {
    actionId,
    input: decideWorkflowGateSchema,
  }),
  'automation-list': operation('automation-list', {
    input: listScheduledJobsSchema,
  }),
  'automation-history': operation('automation-history', {
    input: listScheduledJobRunsSchema,
  }),
  'automation-run': operation('automation-run', {
    actionId,
    revision,
    input: runScheduledJobNowSchema.pick({ id: true }),
  }),
  'automation-decision': operation('automation-decision', {
    actionId,
    input: decideScheduledJobStartSchema,
  }),
  'session-decisions': operation('session-decisions', {
    input: z.strictObject({}),
  }),
  'session-plan': operation('session-plan', {
    actionId,
    input: decideSessionPlanSchema.safeExtend({
      expectedPlanRound: z.number().int().nonnegative(),
    }),
  }),
  'worker-request': operation('worker-request', {
    actionId,
    input: decideDelegationSchema,
  }),
  'worker-plan': operation('worker-plan', {
    actionId,
    input: decideWorkerPlanSchema.safeExtend({
      expectedPlanRound: z.number().int().nonnegative(),
    }),
  }),
};

export const runtimeCommandSchema = z.discriminatedUnion('kind', [
  runtimeOperationSchemas['branch-lease-list'],
  runtimeOperationSchemas['workflow-list'],
  runtimeOperationSchemas['workflow-get'],
  runtimeOperationSchemas['workflow-start'],
  runtimeOperationSchemas['workflow-stop'],
  runtimeOperationSchemas['workflow-gate'],
  runtimeOperationSchemas['automation-list'],
  runtimeOperationSchemas['automation-history'],
  runtimeOperationSchemas['automation-run'],
  runtimeOperationSchemas['automation-decision'],
  runtimeOperationSchemas['session-decisions'],
  runtimeOperationSchemas['session-plan'],
  runtimeOperationSchemas['worker-request'],
  runtimeOperationSchemas['worker-plan'],
]);

export type RuntimeCommand = z.infer<typeof runtimeCommandSchema>;
