import { z } from 'zod';
import {
  autonomyCategories,
  autonomyCategorySchema,
  autonomyScopeSchema,
  computerAutonomyLevelSchema,
  type ComputerAutonomyInput,
} from '@nesvo/contracts';
import { runAutonomyCommand } from './client';

const schemas = {
  autonomy_get: z.strictObject({}),
  autonomy_set: z.strictObject({ level: computerAutonomyLevelSchema }),
  autonomy_override: z.strictObject({
    level: computerAutonomyLevelSchema,
    category: autonomyCategorySchema.nullable().default(null),
    scope: autonomyScopeSchema.default({ kind: 'computer' }),
  }),
  autonomy_override_remove: z.strictObject({ id: z.uuid() }),
  autonomy_history: z.strictObject({
    limit: z.number().int().min(1).max(200).default(50),
    category: autonomyCategorySchema.optional(),
  }),
  autonomy_resolve_waiting: z.strictObject({}),
  autonomy_apply_to_sessions: z.strictObject({}),
  autonomy_categories: z.strictObject({}),
};
type Tool = keyof typeof schemas;

const descriptions: Record<Tool, string> = {
  autonomy_get:
    'Read the autonomy level, overrides and automatic resolution counts of this computer.',
  autonomy_set:
    'Set the autonomy level of this computer: ask, auto or full. Raising it is an owner action.',
  autonomy_override:
    'Set the autonomy level for one decision category or one project, workflow, automation or session.',
  autonomy_override_remove: 'Remove one autonomy override by its ID.',
  autonomy_history: 'List decisions Nesvo resolved automatically.',
  autonomy_resolve_waiting:
    'Resolve the decisions that are waiting now under the current autonomy level.',
  autonomy_apply_to_sessions:
    'Switch existing idle sessions to the permission mode that matches the autonomy level.',
  autonomy_categories:
    'List the decision categories and the answer given for each.',
};

export const autonomyToolNames = new Set<string>(Object.keys(schemas));
export const autonomyTools = (Object.keys(schemas) as Tool[]).map(name => ({
  name,
  description: descriptions[name],
  inputSchema: z.toJSONSchema(schemas[name], { io: 'input' }),
  annotations: {
    readOnlyHint:
      name === 'autonomy_get' ||
      name === 'autonomy_history' ||
      name === 'autonomy_categories',
  },
}));

export async function callAutonomyTool(name: string, args: unknown) {
  const tool = name as Tool;
  if (tool === 'autonomy_categories') return { categories: autonomyCategories };
  let input: ComputerAutonomyInput;
  if (tool === 'autonomy_set')
    input = { action: 'set-level', ...schemas[tool].parse(args ?? {}) };
  else if (tool === 'autonomy_override')
    input = { action: 'set-override', ...schemas[tool].parse(args ?? {}) };
  else if (tool === 'autonomy_override_remove')
    input = { action: 'remove-override', ...schemas[tool].parse(args ?? {}) };
  else if (tool === 'autonomy_history')
    input = { action: 'history', ...schemas[tool].parse(args ?? {}) };
  else if (tool === 'autonomy_resolve_waiting')
    input = { action: 'resolve-waiting' };
  else if (tool === 'autonomy_apply_to_sessions')
    input = { action: 'apply-to-sessions' };
  else input = { action: 'read' };
  return runAutonomyCommand(process.env, input, { source: 'mcp' });
}
