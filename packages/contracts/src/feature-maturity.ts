import { z } from 'zod';

export const featureStatuses = [
  'core',
  'experimental',
  'verified',
  'retired',
  'dev',
] as const;
export const featureStatusSchema = z.enum(featureStatuses);
export type FeatureStatus = z.infer<typeof featureStatusSchema>;

export const featureAreaIds = [
  'session-chat',
  'session-list',
  'new-session',
  'inbox-decisions',
  'saved-results',
  'basic-settings',
  'autonomy-permissions',
  'onboarding-providers',
  'command-palette',
  'session-files',
  'automations',
  'subsessions',
  'workflows',
  'lessons-gate-rules',
  'pull-requests',
  'worktree-providers',
  'costs-usage',
  'agent-configuration',
  'mcp-integrations',
  'external-messages',
  'conversation-import',
  'computers',
  'phone-access',
  'session-terminal',
  'running-apps',
  'data-privacy',
  'component-catalog',
] as const;
export const featureAreaIdSchema = z.enum(featureAreaIds);
export type FeatureAreaId = z.infer<typeof featureAreaIdSchema>;

const featureAreaSchema = z
  .strictObject({
    id: featureAreaIdSchema,
    label: z.string().min(1).max(80),
    status: featureStatusSchema,
    accepted: z
      .strictObject({
        date: z.iso.date(),
        commit: z.string().regex(/^[a-f0-9]{7,40}$/),
      })
      .optional(),
  })
  .refine(
    area => (area.status === 'verified') === !!area.accepted,
    'A verified area records its acceptance date and commit, and only a verified area does.',
  );
export type FeatureArea = z.infer<typeof featureAreaSchema>;

export const featureAreas: readonly FeatureArea[] = z
  .array(featureAreaSchema)
  .refine(
    areas =>
      areas.length === featureAreaIds.length &&
      areas.every((area, index) => area.id === featureAreaIds[index]),
    'Every area is listed once, in registry order.',
  )
  .parse([
    { id: 'session-chat', label: 'Session chat', status: 'core' },
    { id: 'session-list', label: 'Session list', status: 'core' },
    { id: 'new-session', label: 'New session', status: 'core' },
    { id: 'inbox-decisions', label: 'Inbox and decisions', status: 'core' },
    { id: 'saved-results', label: 'Saved results and diff', status: 'core' },
    { id: 'basic-settings', label: 'Basic settings', status: 'core' },
    {
      id: 'autonomy-permissions',
      label: 'Autonomy and permissions',
      status: 'core',
    },
    {
      id: 'onboarding-providers',
      label: 'Onboarding and provider setup',
      status: 'core',
    },
    {
      id: 'command-palette',
      label: 'Command palette and history search',
      status: 'core',
    },
    { id: 'session-files', label: 'Session files', status: 'core' },
    { id: 'automations', label: 'Automations', status: 'experimental' },
    {
      id: 'subsessions',
      label: 'Subsessions and delegation',
      status: 'experimental',
    },
    {
      id: 'workflows',
      label: 'Workflows: definitions, graph editor, runs, gates',
      status: 'experimental',
    },
    {
      id: 'lessons-gate-rules',
      label: 'Lessons and gate rules',
      status: 'experimental',
    },
    {
      id: 'pull-requests',
      label: 'Pull requests and code review',
      status: 'experimental',
    },
    {
      id: 'worktree-providers',
      label: 'Worktree providers and recipes',
      status: 'experimental',
    },
    {
      id: 'costs-usage',
      label: 'Costs, budgets and provider usage',
      status: 'experimental',
    },
    {
      id: 'agent-configuration',
      label: 'Setup profile and agent configuration',
      status: 'experimental',
    },
    {
      id: 'mcp-integrations',
      label: 'MCP, hooks, integrations and repository trust',
      status: 'experimental',
    },
    {
      id: 'external-messages',
      label: 'External messages, watchers and Inbox rules',
      status: 'experimental',
    },
    {
      id: 'conversation-import',
      label: 'Import of conversations',
      status: 'experimental',
    },
    { id: 'computers', label: 'Computers and SSH', status: 'experimental' },
    { id: 'phone-access', label: 'Phone access', status: 'experimental' },
    {
      id: 'session-terminal',
      label: 'Session terminal',
      status: 'experimental',
    },
    { id: 'running-apps', label: 'Running apps', status: 'experimental' },
    {
      id: 'data-privacy',
      label: 'Data, privacy and sharing settings',
      status: 'experimental',
    },
    {
      id: 'component-catalog',
      label: 'Component catalog and scenario gallery',
      status: 'dev',
    },
  ]);

const areasById = new Map(featureAreas.map(area => [area.id, area]));

export function featureArea(id: FeatureAreaId): FeatureArea {
  return areasById.get(id)!;
}

export const isFeatureAreaId = (value: string): value is FeatureAreaId =>
  areasById.has(value as FeatureAreaId);

export const experimentalFeaturesSchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('all') }),
  z.strictObject({
    mode: z.literal('selected'),
    areas: z
      .array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/))
      .max(featureAreaIds.length),
  }),
]);
export type ExperimentalFeatures = z.infer<typeof experimentalFeaturesSchema>;
export const defaultExperimentalFeatures: ExperimentalFeatures = {
  mode: 'selected',
  areas: [],
};

export function unknownExperimentalAreas(setting: ExperimentalFeatures) {
  if (setting.mode === 'all') return [];
  return setting.areas.filter(
    id => !isFeatureAreaId(id) || featureArea(id).status !== 'experimental',
  );
}

export function isFeatureAreaVisible(
  id: FeatureAreaId,
  setting: ExperimentalFeatures,
  development: boolean,
) {
  const { status } = featureArea(id);
  if (status === 'core' || status === 'verified') return true;
  if (status === 'dev') return development;
  if (status === 'retired') return false;
  return setting.mode === 'all' || setting.areas.includes(id);
}

export function showExperimentalAreas(
  setting: ExperimentalFeatures,
  ids: readonly FeatureAreaId[],
): ExperimentalFeatures {
  if (setting.mode === 'all') return setting;
  return {
    mode: 'selected',
    areas: [...new Set([...setting.areas, ...ids])],
  };
}

export type ExperimentalFeatureMarker = {
  area: FeatureAreaId;
  label: string;
  status: 'experimental';
};

export function experimentalFeatureMarker(
  id: FeatureAreaId | undefined,
): ExperimentalFeatureMarker | null {
  if (!id) return null;
  const area = featureArea(id);
  return area.status === 'experimental'
    ? { area: area.id, label: area.label, status: 'experimental' }
    : null;
}

export const featureAreaOfRuntimeOperation: Record<string, FeatureAreaId> = {
  'manager-import-sources': 'conversation-import',
  'manager-import-list': 'conversation-import',
  'manager-import-adopt': 'conversation-import',
  'profile-inspect': 'agent-configuration',
  'profile-apply': 'agent-configuration',
  'branch-lease-list': 'workflows',
  'workflow-list': 'workflows',
  'workflow-get': 'workflows',
  'workflow-start': 'workflows',
  'workflow-stop': 'workflows',
  'workflow-gate': 'workflows',
  'automation-list': 'automations',
  'automation-history': 'automations',
  'automation-run': 'automations',
  'automation-decision': 'automations',
  'worker-request': 'subsessions',
  'worker-plan': 'subsessions',
};

export const featureAreaOfConfigurationArea: Record<string, FeatureAreaId> = {
  'inbox-rules': 'external-messages',
  workflows: 'workflows',
  steps: 'workflows',
  lessons: 'lessons-gate-rules',
  'gate-rules': 'lessons-gate-rules',
  budgets: 'costs-usage',
  automations: 'automations',
  'automation-authority': 'automations',
  watchers: 'external-messages',
  'external-wake': 'external-messages',
  'launch-policy': 'subsessions',
  'setup-profile': 'agent-configuration',
  'setup-profile-file': 'agent-configuration',
  'setup-review': 'agent-configuration',
};

export const featureAreaOfConfigurationKey: Record<string, FeatureAreaId> = {
  'repository-trust': 'mcp-integrations',
  'integration-grants': 'mcp-integrations',
  'usage-holds': 'costs-usage',
  'worktree-providers': 'worktree-providers',
  'worktree-recipes': 'worktree-providers',
  'external-session-routes': 'external-messages',
  'tracked-repositories': 'pull-requests',
  'code-review': 'pull-requests',
  'gate-autonomy': 'workflows',
  'workflow-learning': 'lessons-gate-rules',
  'workflow-project-browser': 'workflows',
  'lesson-settings': 'lessons-gate-rules',
  'transcript-retention': 'data-privacy',
  'coordinator-wake': 'subsessions',
  'running-apps': 'running-apps',
  workflow: 'workflows',
  wake: 'subsessions',
};

export const featureAreaOfExternalTool: Record<string, FeatureAreaId> = {
  inbox_post: 'external-messages',
  inbox_status: 'external-messages',
  inbox_cancel: 'external-messages',
  session_send: 'external-messages',
  session_notify: 'external-messages',
};
