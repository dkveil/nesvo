import { z } from 'zod';
import { MCP_SERVER_NAME_PATTERN, mcpLimits } from '../mcp-selection';
import { reasoningEffortSchema } from '../reasoning-effort';
import {
  claudeModelSchema,
  isProviderSessionMode,
  providerSchema,
  providerSessionModes,
  sessionModeSchema,
} from '../sessions';
import { STEP_OUTPUT_REFERENCE } from './expressions';

export const workflowChildItemLimit = 32;

const itemFailureSchema = z.enum(['continue', 'stop-remaining', 'fail-run']);
const itemObjectSchema = z
  .record(
    z.string().max(64),
    z.union([z.string().max(4000), z.number(), z.boolean(), z.null()]),
  )
  .refine(
    value => Object.keys(value).length <= 16,
    'Use at most 16 item fields.',
  )
  .refine(
    value =>
      value.on_fail === undefined ||
      itemFailureSchema.safeParse(value.on_fail).success,
    'Use continue, stop-remaining or fail-run for an item’s on_fail.',
  );
export const workflowItemSchema = z.union([
  z.string().min(1).max(4000),
  itemObjectSchema,
]);
export const workflowItemsSchema = z
  .array(workflowItemSchema)
  .max(workflowChildItemLimit);

export const workflowItemSourceSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('inline'), values: workflowItemsSchema }),
  z.strictObject({
    kind: z.literal('file'),
    path: z.string().min(1).max(4096),
  }),
  z.strictObject({
    kind: z.literal('output'),
    reference: z.string().max(200).regex(STEP_OUTPUT_REFERENCE),
  }),
]);

export const workflowChildPolicySchema = z
  .strictObject({
    max_parallel: z.number().int().min(1).max(workflowChildItemLimit),
    soft_limit: z.number().int().min(1).max(workflowChildItemLimit).optional(),
    min_free_ram_mb: z.number().int().nonnegative().max(1_048_576),
    min_plan_remaining_percent: z.number().min(0).max(100),
    max_cpu_load_percent: z.number().positive().max(100).optional(),
    on_fail: itemFailureSchema,
  })
  .refine(
    value =>
      value.soft_limit === undefined || value.soft_limit <= value.max_parallel,
    {
      path: ['soft_limit'],
      message: 'The soft limit cannot exceed the hard limit.',
    },
  );

export const childFieldSchema = z
  .string()
  .trim()
  .min(1)
  .max(4096)
  .regex(/^[^\u0000-\u001f\u007f]+$/);
const repositoryName = /^[\w-]+\/[\w.-]+$/;
const template = /\{\{\s*(?:item\.[^{}\s]+|item|index|steps\.[^{}\s]+)\s*\}\}/;

export const isWorkflowChildTemplate = (value: string) => template.test(value);

export const isStepSessionMode = (
  provider: z.infer<typeof providerSchema>,
  mode: z.infer<typeof sessionModeSchema>,
) => mode === 'full-access' || isProviderSessionMode(provider, mode);

export const templatedChildField = (limit: number) =>
  childFieldSchema.max(limit).regex(template);
const templated = templatedChildField;

const childSessionShape = {
  workflow: z
    .string()
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  provider: providerSchema,
  model: z.string().trim().min(1).max(200),
  effort: reasoningEffortSchema.optional(),
  mode: sessionModeSchema,
  max_mode: sessionModeSchema.optional(),
  directory: childFieldSchema.optional(),
  repository: childFieldSchema.max(200).optional(),
  worktree: z.boolean().optional(),
  title: z.string().min(1).max(1000),
  browser: z.boolean().optional(),
  session_control: z.boolean().optional(),
  mcp: z
    .array(z.string().regex(MCP_SERVER_NAME_PATTERN))
    .max(mcpLimits.enabled)
    .optional(),
  hooks: z.boolean().optional(),
};

function withinChildModeCeiling(
  provider: z.infer<typeof providerSchema>,
  mode: z.infer<typeof sessionModeSchema>,
  maximum: z.infer<typeof sessionModeSchema>,
): boolean {
  const ordered: readonly z.infer<typeof sessionModeSchema>[] = [
    ...providerSessionModes[provider],
    'full-access',
  ];
  return (
    ordered.includes(mode) &&
    ordered.includes(maximum) &&
    ordered.indexOf(mode) <= ordered.indexOf(maximum)
  );
}

export const resolvedWorkflowChildSessionSchema = z
  .strictObject(childSessionShape)
  .refine(
    value =>
      !value.max_mode ||
      withinChildModeCeiling(value.provider, value.mode, value.max_mode),
    {
      path: ['mode'],
      message:
        'The expanded mode exceeds the declared max_mode or the maximum is unavailable for this provider.',
    },
  )
  .refine(value => isStepSessionMode(value.provider, value.mode), {
    path: ['mode'],
    message: 'Choose a permission mode supported by the provider.',
  })
  .refine(
    value =>
      value.provider !== 'Claude Code' ||
      claudeModelSchema.safeParse(value.model).success,
    { path: ['model'], message: 'Choose a supported Claude Code model.' },
  )
  .refine(value => !value.repository || repositoryName.test(value.repository), {
    path: ['repository'],
    message: 'Use a tracked GitHub repository in owner/name form.',
  });

export const workflowChildSessionSchema = z
  .strictObject({
    ...childSessionShape,
    provider: z.union([providerSchema, templated(200)]),
    mode: z.union([sessionModeSchema, templated(200)]),
    effort: z.union([reasoningEffortSchema, templated(200)]).optional(),
  })
  .refine(
    value => {
      const provider = providerSchema.safeParse(value.provider).data;
      const mode = sessionModeSchema.safeParse(value.mode).data;
      return (
        !provider ||
        !value.max_mode ||
        (isStepSessionMode(provider, value.max_mode) &&
          (!mode || withinChildModeCeiling(provider, mode, value.max_mode)))
      );
    },
    {
      path: ['max_mode'],
      message:
        'The maximum must be supported by the child provider and include the declared mode.',
    },
  )
  .refine(
    value => {
      const provider = providerSchema.safeParse(value.provider);
      const mode = sessionModeSchema.safeParse(value.mode);
      return (
        !provider.success ||
        !mode.success ||
        isStepSessionMode(provider.data, mode.data)
      );
    },
    {
      path: ['mode'],
      message: 'Choose a permission mode supported by the provider.',
    },
  )
  .refine(
    value =>
      value.provider !== 'Claude Code' ||
      template.test(value.model) ||
      claudeModelSchema.safeParse(value.model).success,
    { path: ['model'], message: 'Choose a supported Claude Code model.' },
  )
  .refine(
    value =>
      !value.repository ||
      template.test(value.repository) ||
      repositoryName.test(value.repository),
    {
      path: ['repository'],
      message: 'Use a tracked GitHub repository in owner/name form.',
    },
  );

export type ResolvedWorkflowChildSession = z.infer<
  typeof resolvedWorkflowChildSessionSchema
>;

const limitList = <T extends z.ZodType>(entry: T) =>
  z
    .array(entry)
    .min(1)
    .max(32)
    .refine(
      values => new Set(values).size === values.length,
      'List each value once.',
    )
    .optional();

export const workflowChildLimitsSchema = z
  .strictObject({
    folders: limitList(childFieldSchema),
    repositories: limitList(childFieldSchema.max(200).regex(repositoryName)),
    providers: limitList(providerSchema),
    models: limitList(z.string().trim().min(1).max(200)),
    modes: limitList(sessionModeSchema),
  })
  .refine(value => Object.values(value).some(Boolean), 'Declare a limit.');

export type WorkflowChildLimits = z.infer<typeof workflowChildLimitsSchema>;

export const CHILD_LIMIT_FIELDS = {
  provider: 'providers',
  model: 'models',
  mode: 'modes',
  repository: 'repositories',
} as const satisfies Record<string, keyof WorkflowChildLimits>;

export type ChildLimitField = keyof typeof CHILD_LIMIT_FIELDS;

export const childLimitViolation = (
  session: Partial<Record<ChildLimitField, string>>,
  limits: WorkflowChildLimits | undefined,
): { field: ChildLimitField; value: string } | null => {
  if (!limits) return null;
  for (const field of Object.keys(CHILD_LIMIT_FIELDS) as ChildLimitField[]) {
    const allowed: readonly string[] | undefined =
      limits[CHILD_LIMIT_FIELDS[field]];
    const value = session[field];
    if (
      allowed &&
      value &&
      !isWorkflowChildTemplate(value) &&
      !allowed.includes(value)
    )
      return { field, value };
  }
  return null;
};

export const childLimitMessage = (
  field: ChildLimitField | 'directory',
  value: string,
  workflow: string,
) => {
  const limit = field === 'directory' ? 'folders' : CHILD_LIMIT_FIELDS[field];
  return `The child session ${field} "${value}" is outside child_limits.${limit} of workflow "${workflow}". Add it to child_limits.${limit} in that workflow to allow it.`;
};

export const workflowChildReportSchema = z.strictObject({
  status: z.enum([
    'passed',
    'failed',
    'rejected',
    'needs-attention',
    'stopped',
    'interrupted',
    'skipped',
  ]),
  summary: z.string().max(2000),
  links: z.array(z.string().max(2048)).max(8),
  pr: z.string().max(2048).optional(),
  notes: z.array(z.string().max(800)).max(8),
  outputs: z
    .record(z.string().max(64), z.string().max(4000))
    .refine(value => Object.keys(value).length <= 16),
});

export const workflowChildItemSchema = z.strictObject({
  index: z
    .number()
    .int()
    .min(0)
    .max(workflowChildItemLimit - 1),
  title: z.string().min(1).max(100),
  sessionId: z.uuid().nullable(),
  state: z.enum(['waiting', 'starting', 'running', 'finished']),
  reason: z.string().max(800).nullable(),
  report: workflowChildReportSchema.nullable(),
});

export const workflowChildQueueSchema = z
  .array(workflowChildItemSchema)
  .max(workflowChildItemLimit);

export type WorkflowChildSession = z.infer<typeof workflowChildSessionSchema>;
export type WorkflowChildPolicy = z.infer<typeof workflowChildPolicySchema>;
export type WorkflowItemSource = z.infer<typeof workflowItemSourceSchema>;
export type WorkflowItem = z.infer<typeof workflowItemsSchema>[number];
export type WorkflowChildItem = z.infer<typeof workflowChildItemSchema>;
export type WorkflowChildReport = z.infer<typeof workflowChildReportSchema>;
