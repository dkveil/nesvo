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

import {
  adoptManagerImportSchema,
  listManagerImportSchema,
} from './manager-import';
import { setupProfileInputSchema } from './setup-profile';
import { terminalEnvironmentProbeInputSchema } from './terminal-environment';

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
  'manager-import-sources': operation('manager-import-sources', {
    input: z.strictObject({}),
  }),
  'manager-import-list': operation('manager-import-list', {
    input: listManagerImportSchema.omit({ root: true }),
  }),
  'manager-import-adopt': operation('manager-import-adopt', {
    actionId,
    input: adoptManagerImportSchema.omit({ requestId: true, root: true }),
  }),
  'profile-inspect': operation('profile-inspect', {
    input: setupProfileInputSchema.options[0].omit({ action: true }),
  }),
  'profile-apply': operation('profile-apply', {
    actionId,
    input: setupProfileInputSchema.options[3].omit({
      action: true,
      actionId: true,
    }),
  }),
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
  'environment-read': operation('environment-read', {
    input: z.strictObject({}),
  }),
  'environment-refresh': operation('environment-refresh', {
    actionId,
    input: z.strictObject({}),
  }),
  'environment-probe': operation('environment-probe', {
    input: terminalEnvironmentProbeInputSchema,
  }),
};

export const runtimeCommandSchema = z.discriminatedUnion('kind', [
  runtimeOperationSchemas['manager-import-sources'],
  runtimeOperationSchemas['manager-import-list'],
  runtimeOperationSchemas['manager-import-adopt'],
  runtimeOperationSchemas['profile-inspect'],
  runtimeOperationSchemas['profile-apply'],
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
  runtimeOperationSchemas['environment-read'],
  runtimeOperationSchemas['environment-refresh'],
  runtimeOperationSchemas['environment-probe'],
]);

export type RuntimeCommand = z.infer<typeof runtimeCommandSchema>;
