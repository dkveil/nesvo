import { z } from 'zod';
import { matchesToolPattern } from './inbox-rules';
import { sessionModeSchema, type SessionMode } from './sessions';

export const workflowLaunchLimits = {
  entries: 64,
  workflow: 64,
  folder: 4096,
} as const;

export const WORKFLOW_LAUNCH_ANY = '*';
export const ALLOW_WORKFLOW_LAUNCH_ONCE = 'Allow once';
export const ALLOW_WORKFLOW_LAUNCH_ALWAYS = 'Always allow';

const patternSchema = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\u0000-\u001f\u007f]+$/, 'Remove control characters.');

export const workflowLaunchEntrySchema = z.strictObject({
  workflow: patternSchema(workflowLaunchLimits.workflow),
  folder: patternSchema(workflowLaunchLimits.folder),
  modes: z
    .array(sessionModeSchema)
    .min(1)
    .max(sessionModeSchema.options.length)
    .transform(values => [...new Set(values)]),
});
export const workflowLaunchPolicySchema = z.strictObject({
  entries: z
    .array(workflowLaunchEntrySchema)
    .max(workflowLaunchLimits.entries)
    .default([]),
});
export type WorkflowLaunchEntry = z.infer<typeof workflowLaunchEntrySchema>;
export type WorkflowLaunchPolicy = z.infer<typeof workflowLaunchPolicySchema>;
export const defaultWorkflowLaunchPolicy: WorkflowLaunchPolicy =
  workflowLaunchPolicySchema.parse({});

export const workflowLaunchPolicyStateSchema = z.strictObject({
  policy: workflowLaunchPolicySchema,
  revision: z.number().int().nonnegative(),
});
export type WorkflowLaunchPolicyState = z.infer<
  typeof workflowLaunchPolicyStateSchema
>;
export const saveWorkflowLaunchPolicySchema = z.strictObject({
  actionId: z.uuid(),
  expectedRevision: z.number().int().nonnegative(),
  policy: workflowLaunchPolicySchema,
});
export type SaveWorkflowLaunchPolicyInput = z.infer<
  typeof saveWorkflowLaunchPolicySchema
>;

export const workflowLaunchFolderKey = (
  folder: string,
  caseSensitive: boolean,
): string => {
  const normalized = folder.replaceAll('\\', '/').replace(/\/+$/, '') || '/';
  return caseSensitive ? normalized : normalized.toLowerCase();
};

export type WorkflowLaunchRequest = {
  workflow: string;
  folder: string;
  mode: SessionMode;
};

export const matchingWorkflowLaunchEntry = (
  policy: WorkflowLaunchPolicy,
  request: WorkflowLaunchRequest,
  caseSensitive: boolean,
): WorkflowLaunchEntry | null => {
  const folder = workflowLaunchFolderKey(request.folder, caseSensitive);
  return (
    policy.entries.find(
      entry =>
        entry.modes.includes(request.mode) &&
        matchesToolPattern(entry.workflow, request.workflow) &&
        matchesToolPattern(
          workflowLaunchFolderKey(entry.folder, caseSensitive),
          folder,
        ),
    ) ?? null
  );
};

export const withWorkflowLaunchEntry = (
  policy: WorkflowLaunchPolicy,
  request: WorkflowLaunchRequest,
  caseSensitive: boolean,
): WorkflowLaunchPolicy => {
  if (matchingWorkflowLaunchEntry(policy, request, caseSensitive))
    return policy;
  const folder = workflowLaunchFolderKey(request.folder, caseSensitive);
  const index = policy.entries.findIndex(
    entry =>
      entry.workflow === request.workflow &&
      workflowLaunchFolderKey(entry.folder, caseSensitive) === folder,
  );
  if (index < 0)
    return {
      entries: [
        ...policy.entries,
        {
          workflow: request.workflow,
          folder: request.folder,
          modes: [request.mode],
        },
      ],
    };
  return {
    entries: policy.entries.map((entry, position) =>
      position === index
        ? { ...entry, modes: [...entry.modes, request.mode] }
        : entry,
    ),
  };
};
