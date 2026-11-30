import { z } from 'zod';
import { toolPathDirectorySchema, toolPathSourceSchema } from './tool-path';

export const TERMINAL_ENVIRONMENT_VARIABLE_LIMIT = 64;
export const TERMINAL_ENVIRONMENT_VALUE_BYTES = 32 * 1024;
export const TERMINAL_ENVIRONMENT_TOOL_LIMIT = 32;

export const environmentVariableNameSchema = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]{0,127}$/, {
    message: 'Use letters, digits and underscores, starting with a letter.',
  });

export const environmentRemovalPatternSchema = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]{0,127}\*?$/, {
    message: 'Use a variable name, or a prefix that ends with * such as AWS_*.',
  });

export const environmentToolNameSchema = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/, {
    message: 'Use a program name without a folder, such as jq.',
  });

export const environmentVariableValueSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('set'),
    value: z
      .string()
      .max(TERMINAL_ENVIRONMENT_VALUE_BYTES)
      .refine(value => !value.includes('\0'), {
        message: 'A value cannot contain a NUL character.',
      }),
  }),
  z.strictObject({
    kind: z.literal('stored'),
    id: z.string().regex(/^[a-f0-9]{32}$/),
  }),
]);
export type EnvironmentVariableValue = z.infer<
  typeof environmentVariableValueSchema
>;

export const environmentVariableSchema = z.strictObject({
  name: environmentVariableNameSchema,
  value: environmentVariableValueSchema,
});
export type EnvironmentVariable = z.infer<typeof environmentVariableSchema>;

export const environmentShellSchema = z
  .string()
  .max(1024)
  .refine(
    value =>
      value === '' ||
      ((value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value)) &&
        !/[\u0000-\u001f\u007f]/.test(value)),
    { message: 'Enter an absolute path to a shell, or leave it empty.' },
  );

export const stepShellSchema = z.enum(['cmd', 'powershell', 'git-bash']);
export type StepShell = z.infer<typeof stepShellSchema>;

export const terminalEnvironmentSettingSchema = z
  .strictObject({
    shell: environmentShellSchema,
    variables: z
      .array(environmentVariableSchema)
      .max(TERMINAL_ENVIRONMENT_VARIABLE_LIMIT),
    removeVariables: z
      .array(environmentRemovalPatternSchema)
      .max(TERMINAL_ENVIRONMENT_VARIABLE_LIMIT),
    tools: z
      .array(environmentToolNameSchema)
      .max(TERMINAL_ENVIRONMENT_TOOL_LIMIT),
    loadShellProfile: z.boolean(),
    stepShell: stepShellSchema,
  })
  .superRefine((value, context) => {
    const names = value.variables.map(variable => variable.name.toUpperCase());
    if (new Set(names).size !== names.length)
      context.addIssue({
        code: 'custom',
        path: ['variables'],
        message: 'Each variable can be set once.',
      });
  });
export type TerminalEnvironmentSetting = z.infer<
  typeof terminalEnvironmentSettingSchema
>;

export const defaultTerminalEnvironmentSetting: TerminalEnvironmentSetting = {
  shell: '',
  variables: [],
  removeVariables: [],
  tools: [],
  loadShellProfile: true,
  stepShell: 'cmd',
};

export const DEFAULT_VISIBLE_TOOLS = [
  'git',
  'gh',
  'node',
  'npm',
  'bun',
  'claude',
  'codex',
] as const;

export const environmentSourceSchema = z.enum([
  'login-shell',
  'launchctl',
  'fallback',
  'terminal',
  'registry',
  'powershell-profile',
]);
export type EnvironmentSource = z.infer<typeof environmentSourceSchema>;

export const environmentAttemptSchema = z.strictObject({
  step: z.enum(['login-shell', 'launchctl', 'registry', 'powershell-profile']),
  program: z.string().max(4096).nullable(),
  state: z.enum(['resolved', 'failed', 'timed-out', 'skipped']),
  durationMs: z.number().int().nonnegative().nullable(),
  detail: z.string().max(300).nullable(),
});
export type EnvironmentAttempt = z.infer<typeof environmentAttemptSchema>;

export const environmentRefreshTriggerSchema = z.enum([
  'start',
  'profile-change',
  'owner',
  'system-broadcast',
  'setting',
]);
export type EnvironmentRefreshTrigger = z.infer<
  typeof environmentRefreshTriggerSchema
>;

const name = z.string().max(256);

export const shellOriginSchema = z.enum([
  'setting',
  'profile',
  'shell-variable',
  'account',
  'system-default',
  'windows-terminal',
  'vscode',
  'registry',
]);
export type ShellOrigin = z.infer<typeof shellOriginSchema>;

export const shellKindSchema = z.enum([
  'zsh',
  'bash',
  'fish',
  'nushell',
  'sh',
  'powershell',
  'git-bash',
  'cmd',
  'other',
]);
export type ShellKind = z.infer<typeof shellKindSchema>;

export const environmentTrustSchema = z.enum(['full', 'restricted']);

export const terminalEnvironmentDiagnosticsSchema = z.strictObject({
  platform: z.enum(['darwin', 'linux', 'win32', 'other']),
  source: environmentSourceSchema,
  capturedBy: z.enum(['desktop', 'host']),
  shell: z.string().max(4096).nullable(),
  shellKind: shellKindSchema.nullable(),
  shellOrigin: shellOriginSchema,
  loadShellProfile: z.boolean(),
  durationMs: z.number().int().nonnegative().nullable(),
  slow: z.boolean(),
  capturedAt: z.iso.datetime(),
  attempts: z.array(environmentAttemptSchema).max(16),
  refresh: z.strictObject({
    state: z.enum(['idle', 'refreshing', 'failed']),
    trigger: environmentRefreshTriggerSchema,
    failure: z.string().max(300).nullable(),
    attemptedAt: z.iso.datetime().nullable(),
  }),
  watchedFiles: z
    .array(z.strictObject({ path: z.string().max(4096), exists: z.boolean() }))
    .max(32),
  path: z.string().max(65_536),
  pathEntries: z
    .array(
      z.strictObject({
        directory: z.string().min(1).max(4096),
        sources: z.array(toolPathSourceSchema).min(1).max(5),
        exists: z.boolean(),
      }),
    )
    .max(512),
  variableNames: z.array(name).max(2048),
  removedNames: z.array(name).max(2048),
  configuredNames: z.array(name).max(TERMINAL_ENVIRONMENT_VARIABLE_LIMIT),
  tools: z
    .array(
      z.strictObject({
        name: z.string().max(64),
        origin: z.enum(['default', 'setting', 'worktree-provider', 'recipe']),
        path: z.string().max(4096).nullable(),
      }),
    )
    .max(128),
  gitBash: z.strictObject({
    state: z.enum(['found', 'configured', 'missing', 'not-applicable']),
    path: z.string().max(4096).nullable(),
  }),
  sshAgent: z.strictObject({
    state: z.enum(['socket', 'pipe', 'missing']),
    detail: z.string().max(300).nullable(),
  }),
  sources: z
    .array(
      z.strictObject({
        source: z.enum([
          'sessions',
          'global-workflows',
          'trusted-repository-workflows',
          'untrusted-workflows',
          'automations',
          'watchers',
          'worktree-providers',
          'recipes',
        ]),
        environment: environmentTrustSchema,
      }),
    )
    .max(16),
  limits: z.strictObject({
    openFiles: z.number().int().nonnegative().nullable(),
    umask: z.string().max(8).nullable(),
  }),
  folders: z
    .array(
      z.strictObject({
        path: z.string().max(4096),
        state: z.enum(['readable', 'denied', 'missing']),
      }),
    )
    .max(32),
  directoryEnvironments: z.number().int().nonnegative(),
  credentials: z.strictObject({
    gh: z.enum(['signed-in', 'signed-out', 'waiting', 'missing', 'unknown']),
    git: z.enum(['available', 'none', 'waiting', 'unknown']),
    checkedAt: z.iso.datetime().nullable(),
  }),
  launch: z.strictObject({
    state: z.enum(['installed', 'disk-image', 'read-only', 'not-applicable']),
    location: z.string().max(4096).nullable(),
  }),
});
export type TerminalEnvironmentDiagnostics = z.infer<
  typeof terminalEnvironmentDiagnosticsSchema
>;

export const terminalEnvironmentInputSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('read') }),
  z.strictObject({
    action: z.literal('propose'),
    setting: terminalEnvironmentSettingSchema,
    baseVersion: z.strictObject({
      type: z.literal('revision'),
      revision: z.number().int().nonnegative(),
    }),
    actionId: z.uuid(),
  }),
]);
export type TerminalEnvironmentInput = z.infer<
  typeof terminalEnvironmentInputSchema
>;

export const terminalEnvironmentDiagnosticsInputSchema = z.strictObject({
  refresh: z.boolean(),
});

export const setupProfileEnvironmentSchema = z.strictObject({
  shell: environmentShellSchema.optional(),
  variables: z
    .record(
      environmentVariableNameSchema,
      z.string().max(TERMINAL_ENVIRONMENT_VALUE_BYTES),
    )
    .optional(),
  removeVariables: z
    .array(environmentRemovalPatternSchema)
    .max(TERMINAL_ENVIRONMENT_VARIABLE_LIMIT)
    .optional(),
  tools: z
    .array(environmentToolNameSchema)
    .max(TERMINAL_ENVIRONMENT_TOOL_LIMIT)
    .optional(),
});
export type SetupProfileEnvironment = z.infer<
  typeof setupProfileEnvironmentSchema
>;

export const terminalEnvironmentProbeInputSchema = z
  .strictObject({
    tool: environmentToolNameSchema.optional(),
    variable: environmentVariableNameSchema.optional(),
  })
  .refine(value => !!value.tool || !!value.variable, {
    message: 'Name a tool, a variable or both.',
  });
export type TerminalEnvironmentProbeInput = z.infer<
  typeof terminalEnvironmentProbeInputSchema
>;

const probeFinding = z.strictObject({
  toolDirectory: z.string().max(4096).nullable(),
  variablePresent: z.boolean().nullable(),
});

export const terminalEnvironmentProbeSchema = z.strictObject({
  current: probeFinding,
  shells: z
    .array(
      probeFinding.extend({
        shell: z.string().max(4096),
        kind: shellKindSchema,
        origin: z.enum([
          'setting',
          'profile',
          'shell-variable',
          'account',
          'system-default',
          'installed',
          'windows-terminal',
          'vscode',
          'registry',
        ]),
        state: z.enum(['resolved', 'failed', 'timed-out', 'skipped']),
      }),
    )
    .max(16),
  suggestion: z.string().max(600),
});
export type TerminalEnvironmentProbe = z.infer<
  typeof terminalEnvironmentProbeSchema
>;

const shellPathSchema = environmentShellSchema.refine(value => value !== '', {
  message: 'Name the shell by its absolute path.',
});

export const environmentChangeInputSchema = z.strictObject({
  shell: environmentShellSchema.nullable().optional(),
  loadShellProfile: z.boolean().optional(),
  addPathDirectories: z.array(toolPathDirectorySchema).max(8).optional(),
  removePathDirectories: z.array(toolPathDirectorySchema).max(32).optional(),
  setVariables: z
    .record(
      environmentVariableNameSchema,
      z.union([
        z.strictObject({
          value: z.string().max(TERMINAL_ENVIRONMENT_VALUE_BYTES),
        }),
        z.strictObject({ fromShell: shellPathSchema }),
      ]),
    )
    .optional(),
  unsetVariables: z
    .array(environmentVariableNameSchema)
    .max(TERMINAL_ENVIRONMENT_VARIABLE_LIMIT)
    .optional(),
  removeVariables: z
    .array(environmentRemovalPatternSchema)
    .max(TERMINAL_ENVIRONMENT_VARIABLE_LIMIT)
    .optional(),
  keepVariables: z
    .array(environmentRemovalPatternSchema)
    .max(TERMINAL_ENVIRONMENT_VARIABLE_LIMIT)
    .optional(),
  tools: z
    .array(environmentToolNameSchema)
    .max(TERMINAL_ENVIRONMENT_TOOL_LIMIT)
    .optional(),
});
export type EnvironmentChangeInput = z.infer<
  typeof environmentChangeInputSchema
>;

export const environmentTools = {
  environment_read: {
    title: 'Read the terminal environment',
    mutation: false,
    input: z.strictObject({}),
    description:
      'Read how this computer builds the environment of sessions, steps and automations: the source shell and where it was detected, PATH, variable names without values, which tools are found and whether a fallback is in use. Call it when a command reports that a program or variable is missing.',
  },
  environment_probe: {
    title: 'Look for a tool or variable in other shells',
    mutation: false,
    input: terminalEnvironmentProbeInputSchema,
    description:
      'Check whether a program or a variable name is available in the shells installed on this computer. Returns the directory that provides the program and yes or no for the variable, never values, plus a suggested fix.',
  },
  environment_refresh: {
    title: 'Refresh the terminal environment',
    mutation: true,
    input: z.strictObject({}),
    description:
      'Read the source shell again, for example after a tool was installed. New sessions, steps and automations get the result; your own commands get it from your next turn.',
  },
  environment_change: {
    title: 'Change the terminal environment',
    mutation: true,
    input: environmentChangeInputSchema,
    description:
      'Propose a change to the terminal environment of this computer: source shell, Load shell profile, additional PATH directories, additional variables (a value, or fromShell to copy it from another shell without seeing it), variables to remove and tools to check. The computer autonomy level decides: at Ask the owner accepts it first, at Auto or Full it applies at once. The result says when it takes effect. Every change is recorded with this session as its source and can be undone.',
  },
} as const;
export type EnvironmentToolName = keyof typeof environmentTools;
export const isEnvironmentToolName = (
  name: string,
): name is EnvironmentToolName => Object.hasOwn(environmentTools, name);
export const environmentToolDefinitions = () =>
  (Object.keys(environmentTools) as EnvironmentToolName[]).map(name => ({
    name,
    description: environmentTools[name].description,
    inputSchema: z.toJSONSchema(environmentTools[name].input, {
      io: 'input',
    }) as Record<string, unknown>,
    mutation: environmentTools[name].mutation,
  }));
