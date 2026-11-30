import {
  runtimeOperationSchemas,
  restrictionKeys,
  restrictionDefinitions,
  type ConfigurationArea,
} from '@nesvo/contracts';

export type ConfigurationCoverage = {
  area: ConfigurationArea;
  settings: string;
  cli: { read: string[]; write: string[] };
  mcp: { read: string[]; write: string[] };
};

const read = {
  cli: ['config list', 'config get'],
  mcp: ['config_list', 'config_get'],
};
const write = {
  cli: ['config propose', 'config apply', 'config undo'],
  mcp: ['config_propose', 'config_apply', 'config_undo'],
};
const entry = (
  area: ConfigurationArea,
  settings: string,
): ConfigurationCoverage => ({
  area,
  settings,
  cli: { read: read.cli, write: write.cli },
  mcp: { read: read.mcp, write: write.mcp },
});

export const configurationCoverage: readonly ConfigurationCoverage[] = [
  ...restrictionKeys.map(key => entry(key, restrictionDefinitions[key].title)),
  entry(
    'settings',
    'Inbox routing, workflow learning, browser in project workflows, minimum free space, additional PATH directories, terminal environment, notifications, keep running, automatic update downloads, running apps, show experimental features',
  ),
  entry(
    'computer',
    'Transcript retention, lesson proposals, coordinator wake on the computer',
  ),
  entry(
    'session-settings',
    'Session title, pin, archive, model and effort, workflow assignment, coordinator wake',
  ),
  entry(
    'defaults',
    'Default folder, new-session provider, model, mode, worktree',
  ),
  entry('appearance', 'Color scheme, interface size'),
  entry(
    'operations',
    'Repository trust, usage holds, read-only integration grants, custom worktree providers, external session routes, worktree recipes, tracked repositories, code review profiles and conventions, saved Claude allow rules, gate autonomy levels, gate trust records, decision memory and gate rule proposals, provider accounts',
  ),
  entry(
    'authority',
    'Session permission mode, Full access per session, Allow Full access switch, Claude allow rules, devices, Phone access, computers',
  ),
  entry(
    'launch-policy',
    'Workflow launch policy, coordinator group size and nesting',
  ),
  entry('inbox-rules', 'Inbox rule files'),
  entry('workflows', 'Workflow definitions'),
  entry('steps', 'Workflow step definitions'),
  entry('lessons', 'Lessons'),
  entry('gate-rules', 'Gate rules'),
  entry('session-groups', 'Session groups and their new-session defaults'),
  entry('budgets', 'Cost budgets'),
  entry('automations', 'Scheduled automations'),
  entry(
    'automation-authority',
    'Automation permission and author mode, workspace, allow rules, Git choices and approval of a withheld definition',
  ),
  entry(
    'watchers',
    'Session message watchers, their routes, start with the app and restarts',
  ),
  entry('external-wake', 'Autonomous wake of a session by external messages'),
  entry('setup-profile', 'Setup profile selection and held repository denials'),
  entry('setup-profile-file', 'Setup profile routing, recipes and fragments'),
  entry('setup-review', 'Setup profile reviews'),
];

export const configurationCoverageCommands = {
  cli: [
    'config capabilities',
    'config status',
    'config history',
    'config decisions',
    'config decide',
    'config device',
    'config features',
    ...Object.keys(runtimeOperationSchemas).map(
      name => 'config runtime ' + name,
    ),
    'autonomy get',
    'autonomy set',
    'autonomy override',
    'autonomy override remove',
    'autonomy history',
    'autonomy resolve-waiting',
    'autonomy apply-to-sessions',
    'autonomy categories',
  ],
  mcp: [
    'config_capabilities',
    'config_status',
    'config_history',
    'config_decisions',
    'config_decide',
    ...Object.keys(runtimeOperationSchemas).map(
      name => 'runtime_' + name.replaceAll('-', '_'),
    ),
    'autonomy_get',
    'autonomy_set',
    'autonomy_override',
    'autonomy_override_remove',
    'autonomy_history',
    'autonomy_resolve_waiting',
    'autonomy_apply_to_sessions',
    'autonomy_categories',
    'features_list',
  ],
} as const;
