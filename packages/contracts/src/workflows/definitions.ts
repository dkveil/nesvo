import { externalTaskStepSchema } from './external-task';
import { z } from 'zod';
import { workflowLanesSchema } from './lanes';
import { humanDecisionFormSchema } from './human-decisions';
import { checkIntentSchema, checkPreferencesSchema } from './checks';
import { promptSkillSchema, type PromptSkill } from '../skills';
import { sessionModeSchema } from '../sessions';
import { decisionRouteSchema } from '../decision-route';
import {
  GATE_RULES_PER_STEP,
  ruleEntryMetricsSchema,
  ruleEntrySchema,
} from '../rule-entries';
import { parsePullRequestUrl } from '../pull-requests';
import { parseUntilCondition, STEP_OUTPUT_REFERENCE } from './expressions';
import {
  workflowChildLimitsSchema,
  workflowChildPolicySchema,
  workflowChildSessionSchema,
  workflowItemSourceSchema,
} from './children';
import { COMMAND_PREFIX_PATTERN } from './command-effects';
import {
  AGENT_TASK_FIELDS,
  agentTaskSettingsShape,
  stepSessionDefaultsSchema,
  enforceAgentTaskRules,
} from './agent-task';
import {
  implicitEdges,
  WORKFLOW_EDGE_CONDITIONS,
  parseEdge,
  workflowGraphLimits,
} from './graph';

export const workflowDefinitionLimits = {
  name: 64,
  body: 262_144,
  specBody: 65_536,
  specTitle: 100,
  description: 400,
  workflowSteps: 200,
  needs: 64,
  commands: 64,
  retries: 20,
  parallelSteps: 32,
  iterations: 20,
  path: 4096,
  catalogSteps: 200,
  catalogWorkflows: 100,
  catalogSpecs: 100,
  notes: 4,
  issues: 200,
  issueMessage: 800,
  minTimeoutMs: 1000,
  maxTimeoutMs: 4 * 60 * 60 * 1000,
  edges: workflowGraphLimits.edges,
  layoutCoordinate: workflowGraphLimits.layoutCoordinate,
} as const;

export const STEP_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const STEP_SKILL_PATTERN =
  /^(?:[a-z0-9]+(?:-[a-z0-9]+)*:)?[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const STEP_DURATION_PATTERN = /^([1-9]\d*)(ms|s|m|h)$/;
export const STEP_NEED_PATTERN =
  /^(?:env:[A-Z_][A-Z0-9_]*|browser|git-signing)$/;

const DURATION_UNIT_MS = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 } as const;

export const parseDurationMs = (value: string): number | null => {
  const match = STEP_DURATION_PATTERN.exec(value);
  if (!match) return null;
  const milliseconds =
    Number(match[1]) *
    DURATION_UNIT_MS[match[2] as keyof typeof DURATION_UNIT_MS];
  return milliseconds >= workflowDefinitionLimits.minTimeoutMs &&
    milliseconds <= workflowDefinitionLimits.maxTimeoutMs
    ? milliseconds
    : null;
};

export const stepTypeSchema = z.enum([
  'command',
  'check',
  'agent',
  'human',
  'action',
  'wait-ci',
  'external-task',
  'until',
  'probe',
  'session',
  'fan-out',
]);

export const isChildWorkflowStep = (type: z.infer<typeof stepTypeSchema>) =>
  type === 'session' || type === 'fan-out';

export const probeKindSchema = z.enum([
  'all',
  'secrets',
  'personal-data',
  'test-integrity',
  'change-size',
]);

export const PULL_REQUEST_NUMBER = /^[1-9]\d{0,8}$/;
const prExpressionSchema = z
  .string()
  .max(250)
  .refine(
    value =>
      STEP_OUTPUT_REFERENCE.test(value) ||
      PULL_REQUEST_NUMBER.test(value) ||
      parsePullRequestUrl(value) !== null,
    'Enter a pull request URL, number or steps.<step>.outputs.<key>.',
  );
export const stepPhaseSchema = z.enum(['plan', 'pre-done', 'pre-push']);
export const stepOnFailSchema = z.enum(['fix', 'stop']);
export const stepEffectSchema = z.enum(['local', 'external']);
export const stepNameSchema = z
  .string()
  .min(1)
  .max(workflowDefinitionLimits.name)
  .regex(
    STEP_NAME_PATTERN,
    'Use lowercase letters, digits and single hyphens.',
  );
export const stepSkillSchema = z
  .string()
  .min(1)
  .max(workflowDefinitionLimits.name)
  .regex(STEP_SKILL_PATTERN, 'Use a skill name such as code-review.');
export const durationSchema = z
  .string()
  .regex(STEP_DURATION_PATTERN, 'Use a duration such as 90s, 15m or 2h.')
  .refine(
    value => parseDurationMs(value) !== null,
    'Use a duration between 1s and 4h.',
  );
export const stepNeedSchema = z
  .string()
  .regex(STEP_NEED_PATTERN, 'Use browser, git-signing or env:NAME.');

const hasDuplicates = (values: readonly string[]) =>
  new Set(values).size !== values.length;

const workflowGateNamesSchema = z
  .array(stepNameSchema)
  .min(1)
  .max(workflowDefinitionLimits.workflowSteps)
  .refine(values => !hasDuplicates(values), 'List each name once.');

export const stepCommandPrefixSchema = z
  .string()
  .max(200)
  .regex(
    COMMAND_PREFIX_PATTERN,
    'Write a command prefix as one to eight plain words, such as "gh pr view".',
  );

const stepDefinitionShape = {
  external_task: externalTaskStepSchema.optional(),
  delegate: stepNameSchema.optional(),
  prepare: z.boolean().optional(),
  decision: humanDecisionFormSchema.optional(),
  join: z.enum(['all', 'reached']).optional(),
  required: z.boolean().optional(),
  name: stepNameSchema,
  type: stepTypeSchema,
  phase: stepPhaseSchema,
  skill: stepSkillSchema.nullable().default(null),
  prompt_skill: promptSkillSchema.optional(),
  timeout: durationSchema.default('15m'),
  pr: prExpressionSchema.optional(),
  probe: probeKindSchema.optional(),
  intent: checkIntentSchema.optional(),
  preferred: checkPreferencesSchema.optional(),
  session: workflowChildSessionSchema.optional(),
  items: workflowItemSourceSchema.optional(),
  policy: workflowChildPolicySchema.optional(),
  max_depth: z.number().int().min(1).max(8).optional(),
  repeat: z
    .array(stepNameSchema)
    .min(1)
    .max(workflowDefinitionLimits.workflowSteps - 1)
    .refine(values => !hasDuplicates(values), 'List each repeated step once.')
    .optional(),
  condition: z
    .string()
    .max(500)
    .refine(
      value => parseUntilCondition(value) !== null,
      'Use steps.<step>.outputs.<key> == "value" or != "value".',
    )
    .optional(),
  max_iterations: z
    .number()
    .int()
    .min(1)
    .max(workflowDefinitionLimits.iterations)
    .optional(),
  poll_interval: durationSchema
    .refine(
      value => (parseDurationMs(value) ?? Infinity) <= 60_000,
      'Poll every 1s to 1m.',
    )
    .optional(),
  retry_backoff: durationSchema.optional(),
  retry_on: z
    .array(z.enum(['lost', 'failed', 'limit']))
    .max(3)
    .optional(),
  idempotent: z.boolean().optional(),
  retries: z
    .number()
    .int()
    .min(0)
    .max(workflowDefinitionLimits.retries)
    .default(0),
  on_fail: stepOnFailSchema.default('stop'),
  effect: stepEffectSchema.default('local'),
  requires_gates: workflowGateNamesSchema.optional(),
  waive_human_gate: z.literal(true).optional(),
  commands: z
    .array(stepCommandPrefixSchema)
    .min(1)
    .max(workflowDefinitionLimits.commands)
    .refine(values => !hasDuplicates(values), 'List each prefix once.')
    .optional(),
  explicitLocalEffect: z.literal(true).optional(),
  ...agentTaskSettingsShape,
  needs: z
    .array(stepNeedSchema)
    .max(workflowDefinitionLimits.needs)
    .default([])
    .refine(values => !hasDuplicates(values), 'List each need once.'),
  body: z.string().max(workflowDefinitionLimits.body),
};

type StepRuleSubject = Partial<
  z.infer<z.ZodObject<typeof agentTaskSettingsShape>>
> & {
  external_task?: z.infer<typeof externalTaskStepSchema>;
  delegate?: string;
  prepare?: boolean;
  decision?: z.infer<typeof humanDecisionFormSchema>;
  type: z.infer<typeof stepTypeSchema>;
  skill: string | null;
  prompt_skill?: PromptSkill;
  retries: number;
  pr?: string;
  probe?: z.infer<typeof probeKindSchema>;
  intent?: z.infer<typeof checkIntentSchema>;
  preferred?: z.infer<typeof checkPreferencesSchema>;
  session?: z.infer<typeof workflowChildSessionSchema>;
  items?: z.infer<typeof workflowItemSourceSchema>;
  policy?: z.infer<typeof workflowChildPolicySchema>;
  max_depth?: number;
  repeat?: string[];
  condition?: string;
  max_iterations?: number;
  poll_interval?: string;
  retry_backoff?: string;
  retry_on?: ('lost' | 'failed' | 'limit')[];
  idempotent?: boolean;
  effect: z.infer<typeof stepEffectSchema>;
  requires_gates?: string[];
  waive_human_gate?: true;
  commands?: string[];
  body: string;
};

const enforceStepRules = (value: StepRuleSubject, context: z.RefinementCtx) => {
  if ((value.type === 'external-task') !== !!value.external_task)
    context.addIssue({
      code: 'custom',
      path: ['external_task'],
      message: 'An external task requires an adapter mapping.',
    });
  if (
    value.type === 'external-task' &&
    (value.retries || value.idempotent || value.retry_backoff)
  )
    context.addIssue({
      code: 'custom',
      path: ['retries'],
      message:
        'External tasks reconcile an existing task without repeating start.',
    });
  if (
    value.requires_gates &&
    value.type !== 'external-task' &&
    value.type !== 'command' &&
    value.type !== 'action'
  )
    context.addIssue({
      code: 'custom',
      path: ['requires_gates'],
      message: 'Only command and action steps can require named gates.',
    });
  if (
    value.waive_human_gate &&
    value.type !== 'external-task' &&
    value.type !== 'command' &&
    value.type !== 'action'
  )
    context.addIssue({
      code: 'custom',
      path: ['waive_human_gate'],
      message: 'Only command and action steps can waive the human gate.',
    });
  if (value.type === 'agent') enforceAgentTaskRules(value, context);
  else
    for (const field of AGENT_TASK_FIELDS)
      if (value[field] !== undefined)
        context.addIssue({
          code: 'custom',
          path: [field],
          message: 'This field belongs to an agent step.',
        });
  if (value.commands && value.mode && value.mode !== 'read-only')
    context.addIssue({
      code: 'custom',
      path: ['commands'],
      message:
        'Command prefixes apply to a step without a mode. A step that names a mode uses that mode.',
    });
  if (value.commands && value.type !== 'agent')
    context.addIssue({
      code: 'custom',
      path: ['commands'],
      message: 'Only agent steps declare command prefixes.',
    });
  if (value.type !== 'human' && value.delegate)
    context.addIssue({
      code: 'custom',
      path: ['delegate'],
      message: 'Only human steps can name a gate policy.',
    });
  if (value.type !== 'human' && value.prepare !== undefined)
    context.addIssue({
      code: 'custom',
      path: ['prepare'],
      message: 'Only human steps configure gate preparation.',
    });
  if (value.type !== 'human' && value.decision)
    context.addIssue({
      code: 'custom',
      path: ['decision'],
      message: 'Only human steps declare a decision form.',
    });
  const child = isChildWorkflowStep(value.type);
  const fanOut = value.type === 'fan-out';
  if ((value.type === 'check') !== (value.intent !== undefined))
    context.addIssue({
      code: 'custom',
      path: ['intent'],
      message:
        value.type === 'check'
          ? 'Choose a check intent.'
          : 'Intent belongs to a Check step.',
    });
  if (value.preferred && value.type !== 'check')
    context.addIssue({
      code: 'custom',
      path: ['preferred'],
      message: 'Preferences belong to a Check step.',
    });
  for (const [field, required] of [
    ['session', child],
    ['items', fanOut],
    ['policy', fanOut],
  ] as const)
    if ((value[field] !== undefined) !== required)
      context.addIssue({
        code: 'custom',
        path: [field],
        message: required
          ? 'This field is required for this step type.'
          : 'This field belongs to a child workflow step.',
      });
  if (value.max_depth !== undefined && !child)
    context.addIssue({
      code: 'custom',
      path: ['max_depth'],
      message: 'This field belongs to a child workflow step.',
    });
  if ((!child && value.retry_on) || (child && value.idempotent))
    context.addIssue({
      code: 'custom',
      path: [child ? 'idempotent' : 'retry_on'],
      message:
        'Child sessions resume by failure class. Use retry_on only on session and fan-out steps and omit idempotent.',
    });
  if (value.probe !== undefined && value.type !== 'probe')
    context.addIssue({
      code: 'custom',
      path: ['probe'],
      message: 'This field belongs to a Diff probe step.',
    });
  for (const field of ['repeat', 'condition', 'max_iterations'] as const)
    if ((value.type === 'until') !== (value[field] !== undefined))
      context.addIssue({
        code: 'custom',
        path: [field],
        message:
          value.type === 'until'
            ? 'This field is required for Loop until.'
            : 'This field belongs to a Loop until step.',
      });
  if (value.type === 'until' && (value.retries !== 0 || value.retry_backoff))
    context.addIssue({
      code: 'custom',
      path: ['retries'],
      message: 'Set the loop iteration limit instead.',
    });
  for (const field of ['pr', 'poll_interval'] as const)
    if (value.type !== 'wait-ci' && value[field] !== undefined)
      context.addIssue({
        code: 'custom',
        path: [field],
        message: 'This field belongs to a Wait for PR checks step.',
      });
  if (
    value.type === 'human' &&
    (value.retries !== 0 || value.retry_backoff || value.idempotent)
  )
    context.addIssue({
      code: 'custom',
      path: ['retries'],
      message: 'Human steps do not retry.',
    });
  if (
    value.effect === 'external' &&
    value.type !== 'external-task' &&
    value.type !== 'command' &&
    value.type !== 'action'
  )
    context.addIssue({
      code: 'custom',
      path: ['effect'],
      message: 'Only command and action steps declare an external effect.',
    });
  if (
    value.prompt_skill &&
    ((!child && value.type !== 'agent') || value.skill !== null)
  )
    context.addIssue({
      code: 'custom',
      path: ['prompt_skill'],
      message: 'Choose one skill for an agent or child session prompt.',
    });
  if (value.type !== 'agent' && value.skill !== null)
    context.addIssue({
      code: 'custom',
      path: ['skill'],
      message: 'Only agent steps invoke a skill.',
    });
  if (
    !value.body.trim() &&
    value.type !== 'external-task' &&
    value.type !== 'wait-ci' &&
    value.type !== 'until' &&
    value.type !== 'probe' &&
    (value.type !== 'agent' || value.skill === null)
  )
    context.addIssue({
      code: 'custom',
      path: ['body'],
      message:
        value.type === 'agent'
          ? 'Agent steps need instructions or a skill.'
          : 'The step body is empty.',
    });
};

export const stepDefinitionSchema = z
  .strictObject(stepDefinitionShape)
  .superRefine(enforceStepRules);

const workflowStepNamesSchema = z
  .array(stepNameSchema)
  .min(1)
  .max(workflowDefinitionLimits.workflowSteps)
  .refine(values => !hasDuplicates(values), 'List each step once.');

const workflowDefinitionShape = {
  launches: workflowGateNamesSchema.optional(),
  max_child_sessions: z.number().int().min(1).max(32).optional(),
  max_parallel_steps: z
    .number()
    .int()
    .min(1)
    .max(workflowDefinitionLimits.parallelSteps)
    .optional(),
  child_limits: workflowChildLimitsSchema.optional(),
  step_sessions: stepSessionDefaultsSchema.optional(),
  waive_human_gates: z.literal(true).optional(),
  mode: sessionModeSchema.exclude(['full-access']).optional(),
  decision_memory: z.enum(['review', 'automatic']).optional(),
  lanes: workflowLanesSchema.optional(),
  name: stepNameSchema,
  description: z.string().max(workflowDefinitionLimits.description).default(''),
  body: z.string().max(workflowDefinitionLimits.body).default(''),
  decisions: decisionRouteSchema.optional(),
};

export const workflowEdgeConditionSchema = z.enum(WORKFLOW_EDGE_CONDITIONS);
export const workflowEdgeSchema = z
  .string()
  .min(3)
  .max(workflowGraphLimits.edgeText)
  .refine(
    value => parseEdge(value) !== null,
    'Write an edge as "<step> -> <step>" with an optional "on success", "on failure" or "on any".',
  );
const workflowEdgesSchema = z
  .array(workflowEdgeSchema)
  .max(workflowDefinitionLimits.edges);
const layoutCoordinateSchema = z
  .number()
  .int()
  .min(-workflowDefinitionLimits.layoutCoordinate)
  .max(workflowDefinitionLimits.layoutCoordinate);
export const workflowLayoutSchema = z
  .record(z.string(), z.tuple([layoutCoordinateSchema, layoutCoordinateSchema]))
  .refine(
    value =>
      Object.keys(value).length <= workflowDefinitionLimits.workflowSteps,
    `Place at most ${workflowDefinitionLimits.workflowSteps} steps in the layout.`,
  );

export const workflowDefinitionSchema = z.strictObject({
  ...workflowDefinitionShape,
  steps: workflowStepNamesSchema,
  edges: workflowEdgesSchema.optional(),
  layout: workflowLayoutSchema.optional(),
});

export const taskSpecSchema = z.strictObject({
  workflow: stepNameSchema,
  title: z
    .string()
    .trim()
    .min(1)
    .max(workflowDefinitionLimits.specTitle)
    .optional(),
  body: z
    .string()
    .max(workflowDefinitionLimits.specBody)
    .refine(value => value.trim().length > 0, 'The task spec is empty.'),
});

export const definitionHashSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const definitionScopeSchema = z.enum(['global', 'project']);
export const definitionKindSchema = z.enum(['step', 'workflow']);
const definitionPathSchema = z
  .string()
  .min(1)
  .max(workflowDefinitionLimits.path);

export const definitionSourceSchema = z.strictObject({
  scope: definitionScopeSchema,
  path: definitionPathSchema,
  contentHash: definitionHashSchema,
});

const definitionNotesSchema = z
  .array(z.string().min(1).max(workflowDefinitionLimits.issueMessage))
  .max(workflowDefinitionLimits.notes)
  .default([]);

export const resolvedGateRuleSchema = ruleEntrySchema.safeExtend({
  type: z.literal('gate-rule'),
  source: definitionSourceSchema,
  metrics: ruleEntryMetricsSchema.optional(),
  undo: z
    .strictObject({ conversationId: z.uuid(), changeId: z.uuid() })
    .optional(),
});
export type ResolvedGateRule = z.infer<typeof resolvedGateRuleSchema>;

export const resolvedDecisionPrecedentSchema = ruleEntrySchema.safeExtend({
  type: z.literal('decision'),
  source: definitionSourceSchema,
  metrics: ruleEntryMetricsSchema.optional(),
  undo: z
    .strictObject({ conversationId: z.uuid(), changeId: z.uuid() })
    .optional(),
});

export type ResolvedDecisionPrecedent = z.infer<
  typeof resolvedDecisionPrecedentSchema
>;

export const resolvedStepSchema = stepDefinitionSchema.safeExtend({
  source: definitionSourceSchema,
  notes: definitionNotesSchema,
  gateRules: z
    .array(resolvedGateRuleSchema)
    .max(GATE_RULES_PER_STEP)
    .optional(),
});

export const resolvedGraphEdgeSchema = z.strictObject({
  from: stepNameSchema,
  to: stepNameSchema,
  when: workflowEdgeConditionSchema,
  predicate: z.string().max(workflowGraphLimits.edgeText).optional(),
});

export const resolvedGraphSchema = z.strictObject({
  explicit: z.boolean(),
  edges: z.array(resolvedGraphEdgeSchema).max(workflowDefinitionLimits.edges),
});

export const resolvedWorkflowSchema = z
  .strictObject({
    ...workflowDefinitionShape,
    source: definitionSourceSchema,
    notes: definitionNotesSchema,
    steps: z
      .array(resolvedStepSchema)
      .min(1)
      .max(workflowDefinitionLimits.workflowSteps),
    edges: workflowEdgesSchema.optional(),
    layout: workflowLayoutSchema.optional(),
    graph: resolvedGraphSchema.optional(),
  })
  .refine(value => !hasDuplicates(value.steps.map(step => step.name)), {
    path: ['steps'],
    message: 'List each step once.',
  })
  .transform(({ graph, ...workflow }) => ({
    ...workflow,
    graph: graph ?? { explicit: false, edges: implicitEdges(workflow.steps) },
  }));

export const definitionIssueSchema = z.strictObject({
  severity: z.enum(['error', 'warning']),
  path: z.string().max(workflowDefinitionLimits.path),
  line: z.number().int().positive().nullable(),
  message: z.string().min(1).max(workflowDefinitionLimits.issueMessage),
});

export const taskSpecSummarySchema = z.strictObject({
  workflow: stepNameSchema,
  title: z.string().max(workflowDefinitionLimits.specTitle).nullable(),
  source: definitionSourceSchema,
});

export const definitionCatalogSchema = z.strictObject({
  precedents: z.array(resolvedDecisionPrecedentSchema).max(200).optional(),
  roots: z.strictObject({
    global: definitionPathSchema.nullable(),
    project: definitionPathSchema.nullable(),
  }),
  steps: z.array(resolvedStepSchema).max(workflowDefinitionLimits.catalogSteps),
  workflows: z
    .array(resolvedWorkflowSchema)
    .max(workflowDefinitionLimits.catalogWorkflows),
  gateRules: z.array(resolvedGateRuleSchema).max(400).optional(),
  specs: z
    .array(taskSpecSummarySchema)
    .max(workflowDefinitionLimits.catalogSpecs)
    .default([]),
  issues: z.array(definitionIssueSchema).max(workflowDefinitionLimits.issues),
});

export type StepType = z.infer<typeof stepTypeSchema>;
export type StepPhase = z.infer<typeof stepPhaseSchema>;
export type StepOnFail = z.infer<typeof stepOnFailSchema>;
export type StepEffect = z.infer<typeof stepEffectSchema>;
export type StepDefinition = z.infer<typeof stepDefinitionSchema>;
export type StepDefinitionInput = z.input<typeof stepDefinitionSchema>;
export type WorkflowDefinition = z.infer<typeof workflowDefinitionSchema>;
export type TaskSpec = z.infer<typeof taskSpecSchema>;
export type DefinitionScope = z.infer<typeof definitionScopeSchema>;
export type DefinitionKind = z.infer<typeof definitionKindSchema>;
export type DefinitionSource = z.infer<typeof definitionSourceSchema>;
export type ResolvedStep = z.infer<typeof resolvedStepSchema>;
export type ResolvedWorkflow = z.infer<typeof resolvedWorkflowSchema>;
export type TaskSpecSummary = z.infer<typeof taskSpecSummarySchema>;
export type DefinitionIssue = z.infer<typeof definitionIssueSchema>;
export type DefinitionCatalog = z.infer<typeof definitionCatalogSchema>;
export type WorkflowEdgeCondition = z.infer<typeof workflowEdgeConditionSchema>;
export type WorkflowLayout = z.infer<typeof workflowLayoutSchema>;
export type ResolvedGraph = z.infer<typeof resolvedGraphSchema>;
