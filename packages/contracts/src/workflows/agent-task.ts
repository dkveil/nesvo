import { z } from 'zod';
import { MCP_SERVER_NAME_PATTERN, mcpLimits } from '../mcp-selection';
import { reasoningEffortSchema } from '../reasoning-effort';
import {
  isProviderSessionMode,
  providerSchema,
  sessionModeSchema,
} from '../sessions';
import { promptSkillSchema } from '../skills';
import { childFieldSchema, templatedChildField } from './children';

export const AGENT_OUTPUT_TYPES = [
  'string',
  'number',
  'boolean',
  'string-list',
  'object-list',
] as const;
export type AgentOutputType = (typeof AGENT_OUTPUT_TYPES)[number];

export const agentTaskLimits = {
  prompt: 32_768,
  criteria: 8000,
  criteriaItems: 32,
  attempts: 10,
  listItems: 32,
  skills: 64,
  outputs: 16,
  outputKey: 64,
  outputValue: 4000,
} as const;

const OUTPUT_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]*$/;

export const agentTaskOutputsSchema = z
  .record(
    z.string().max(agentTaskLimits.outputKey).regex(OUTPUT_KEY_PATTERN),
    z.enum(AGENT_OUTPUT_TYPES),
  )
  .refine(value => {
    const count = Object.keys(value).length;
    return count > 0 && count <= agentTaskLimits.outputs;
  }, `Declare 1 to ${agentTaskLimits.outputs} outputs.`);

export const agentTaskCriteriaSchema = z.union([
  z.string().trim().min(1).max(agentTaskLimits.criteria),
  z
    .array(z.string().trim().min(1).max(1000))
    .min(1)
    .max(agentTaskLimits.criteriaItems),
]);

const modelSchema = z.string().trim().min(1).max(200);

const stepSessionShape = {
  provider: providerSchema.optional(),
  model: modelSchema.optional(),
  effort: reasoningEffortSchema.optional(),
};

export const stepSessionDefaultsSchema = z
  .strictObject(stepSessionShape)
  .refine(value => Object.values(value).some(Boolean), 'Name a default.');

export const agentTaskVerifierSchema = z
  .strictObject({
    runs_in: z.literal('new').optional(),
    ...stepSessionShape,
  })
  .refine(value => Object.values(value).some(Boolean), 'Name a verifier.');

export const AGENT_STEP_SESSIONS = ['author', 'new'] as const;

export const agentTaskSettingsShape = {
  runs_in: z.enum(AGENT_STEP_SESSIONS).optional(),
  skills: z
    .array(z.string().trim().min(1).max(128))
    .max(agentTaskLimits.skills)
    .refine(
      values => new Set(values).size === values.length,
      'List each skill once.',
    )
    .optional(),
  provider: z.union([providerSchema, templatedChildField(200)]).optional(),
  model: modelSchema.optional(),
  effort: z.union([reasoningEffortSchema, templatedChildField(200)]).optional(),
  mode: z.union([sessionModeSchema, templatedChildField(200)]).optional(),
  directory: childFieldSchema.optional(),
  repository: childFieldSchema.max(200).optional(),
  worktree: z.boolean().optional(),
  browser: z.boolean().optional(),
  session_control: z.boolean().optional(),
  mcp: z
    .array(z.string().regex(MCP_SERVER_NAME_PATTERN))
    .max(mcpLimits.enabled)
    .optional(),
  hooks: z.boolean().optional(),
  criteria: agentTaskCriteriaSchema.optional(),
  verifier: agentTaskVerifierSchema.optional(),
  attempts: z.number().int().min(1).max(agentTaskLimits.attempts).optional(),
  outputs: agentTaskOutputsSchema.optional(),
};

export const AGENT_TASK_FIELDS = Object.keys(
  agentTaskSettingsShape,
) as (keyof typeof agentTaskSettingsShape)[];

const OWN_SESSION_FIELDS = ['provider', 'model', 'effort'] as const;

const WORKING_FIELDS = [
  'directory',
  'repository',
  'worktree',
  'browser',
  'session_control',
] as const satisfies readonly (keyof typeof agentTaskSettingsShape)[];

type AgentTaskSettings = z.infer<z.ZodObject<typeof agentTaskSettingsShape>>;

export const enforceAgentTaskRules = (
  value: Partial<AgentTaskSettings>,
  context: z.RefinementCtx,
) => {
  const issue = (field: string, message: string) =>
    context.addIssue({ code: 'custom', path: [field], message });
  const own = value.runs_in === 'new';
  if (!own)
    for (const field of [...OWN_SESSION_FIELDS, ...WORKING_FIELDS])
      if (value[field] !== undefined)
        issue(
          field,
          `Set runs_in: new on this step to use ${field}. Without it the step is a turn in the session that runs the workflow.`,
        );
  if (own && !value.mode)
    for (const field of WORKING_FIELDS)
      if (value[field] !== undefined)
        issue(
          field,
          `Name a mode on this step to use ${field}. Without a mode its session stays read-only and returns a verdict.`,
        );
  if (value.verifier && !value.criteria)
    issue('verifier', 'A verifier checks criteria. Add criteria to use it.');
  if (value.attempts && value.attempts > 1 && !value.criteria && !value.outputs)
    issue(
      'attempts',
      'More than one attempt needs criteria or outputs to check.',
    );
  const provider = providerSchema.safeParse(value.provider);
  const mode = sessionModeSchema.safeParse(value.mode);
  if (
    provider.success &&
    mode.success &&
    !isProviderSessionMode(provider.data, mode.data)
  )
    issue('mode', 'Choose a permission mode supported by the provider.');
};

export const agentTaskSpecSchema = z
  .strictObject({
    prompt: z.string().trim().min(1).max(agentTaskLimits.prompt),
    prompt_skill: promptSkillSchema.optional(),
    ...agentTaskSettingsShape,
  })
  .superRefine(enforceAgentTaskRules);

export type AgentTaskSpec = z.infer<typeof agentTaskSpecSchema>;
export type AgentTaskOutputs = z.infer<typeof agentTaskOutputsSchema>;

export const AGENT_OUTPUT_BLOCK = 'nesvo-outputs';

const outputBlock = new RegExp(
  '```' + AGENT_OUTPUT_BLOCK + '[ \\t]*\\r?\\n([\\s\\S]*?)\\r?\\n?```',
  'g',
);

const typeLabels: Record<AgentOutputType, string> = {
  string: 'text',
  number: 'a number',
  boolean: 'true or false',
  'string-list': 'a list of text values',
  'object-list': 'a list of flat objects with text, number or boolean fields',
};

export const agentOutputInstruction = (declared: AgentTaskOutputs) =>
  [
    'End your reply with one fenced block that starts with ```' +
      AGENT_OUTPUT_BLOCK +
      ' and holds a single JSON object with exactly these keys:',
    ...Object.entries(declared).map(
      ([name, type]) => `- ${name}: ${typeLabels[type]}`,
    ),
  ].join('\n');

const flatValue = (value: unknown) =>
  value === null || ['string', 'number', 'boolean'].includes(typeof value);

const validOutput = (type: AgentOutputType, value: unknown): boolean => {
  if (type === 'string') return typeof value === 'string';
  if (type === 'number')
    return typeof value === 'number' && Number.isFinite(value);
  if (type === 'boolean') return typeof value === 'boolean';
  if (!Array.isArray(value) || value.length > agentTaskLimits.listItems)
    return false;
  return type === 'string-list'
    ? value.every(item => typeof item === 'string' && item.length > 0)
    : value.every(
        item =>
          item !== null &&
          typeof item === 'object' &&
          !Array.isArray(item) &&
          Object.keys(item).length <= 16 &&
          Object.values(item).every(flatValue),
      );
};

export type AgentOutputsResult =
  { outputs: Record<string, string> } | { reason: string };

export function parseAgentOutputs(
  reply: string,
  declared: AgentTaskOutputs,
): AgentOutputsResult {
  const block = [...reply.matchAll(outputBlock)].at(-1)?.[1];
  if (block === undefined)
    return {
      reason: `The reply has no ${AGENT_OUTPUT_BLOCK} block with the declared outputs.`,
    };
  let value: unknown;
  try {
    value = JSON.parse(block);
  } catch {
    return { reason: `The ${AGENT_OUTPUT_BLOCK} block is not valid JSON.` };
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    return { reason: `The ${AGENT_OUTPUT_BLOCK} block must be a JSON object.` };
  const record = value as Record<string, unknown>;
  const unknown = Object.keys(record).find(
    key => !Object.hasOwn(declared, key),
  );
  if (unknown)
    return {
      reason: `Output "${unknown.slice(0, 64)}" is not declared in outputs.`,
    };
  const outputs: Record<string, string> = {};
  for (const [name, type] of Object.entries(declared)) {
    if (!Object.hasOwn(record, name))
      return { reason: `Output "${name}" is missing.` };
    if (!validOutput(type, record[name]))
      return { reason: `Output "${name}" must be ${typeLabels[type]}.` };
    const text =
      typeof record[name] === 'string'
        ? record[name]
        : JSON.stringify(record[name]);
    if (text.length > agentTaskLimits.outputValue)
      return {
        reason: `Output "${name}" is longer than ${agentTaskLimits.outputValue} characters.`,
      };
    outputs[name] = text;
  }
  return { outputs };
}
