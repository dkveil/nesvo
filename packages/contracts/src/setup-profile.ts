import { z } from 'zod';
import { inboxRuleFieldsSchema, inboxSettingsSchema } from './inbox-rules';
import { repositoryPatternSchema } from './repository-identity';
import {
  scheduledJobLimits,
  scheduledJobModeSchema,
  scheduledJobPermissionsSchema,
  scheduledJobRuleSchema,
  scheduledJobTimeZoneSchema,
  scheduledJobWorkspaceSchema,
} from './scheduled-jobs';
import {
  externalSessionGroupSchema,
  externalSessionKindSchema,
  externalSessionTargetSchema,
} from './external-session-messages';
import {
  coordinatorGroupLimit,
  providerSchema,
  SESSION_BRANCH_PATTERN,
} from './sessions';
import { setupProfileAutonomySchema } from './computer-autonomy';
import { toolPathDirectoriesSchema } from './tool-path';
import { setupProfileEnvironmentSchema } from './terminal-environment';

const id = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const label = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u);
export const setupProfilePathSchema = z
  .string()
  .min(1)
  .max(4096)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u);
export const setupProfileDigestSchema = z.string().regex(/^[a-f0-9]{64}$/);
const relativePath = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/u)
  .refine(path => path.split('/').every(part => part !== '.' && part !== '..'));
const repo = z
  .string()
  .min(3)
  .max(400)
  .regex(/^[a-z0-9][a-z0-9.:-]*\/[a-zA-Z0-9_.*-]+(?:\/[a-zA-Z0-9_.*-]+)*$/u);
const branch = z
  .string()
  .min(1)
  .max(200)
  .regex(/^(?:[A-Za-z0-9._/-]|<(?:type|TICKET|slug|id)>)+$/u)
  .refine(template =>
    SESSION_BRANCH_PATTERN.test(
      template.replaceAll(/<(?:type|TICKET|slug|id)>/gu, 'input'),
    ),
  );

export const setupSecretReferenceSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('env'),
    name: z.string().regex(/^[A-Z_][A-Z0-9_]{0,63}$/),
  }),
  z.strictObject({
    kind: z.literal('keychain'),
    service: label,
    account: label,
  }),
]);

const environmentVariable = z.strictObject({
  name: z.string().regex(/^[A-Z_][A-Z0-9_]{0,63}$/),
  from: setupSecretReferenceSchema,
});
export const setupProfileDirectCommandSchema = z.strictObject({
  executable: setupProfilePathSchema.refine(value => {
    const leaf = value.split(/[\\/]/u).at(-1)?.toLowerCase() ?? '';
    return (
      !/\.(?:cmd|bat|ps1)$/u.test(leaf) &&
      !/^(?:sh|ash|bash|dash|fish|zsh|ksh|csh|tcsh|cmd|powershell|pwsh)(?:\.exe)?$/u.test(
        leaf,
      )
    );
  }, 'Use a direct executable without a shell.'),
  argv: z
    .array(
      z
        .string()
        .max(4096)
        .regex(/^[^\p{Cc}\p{Cf}`]*$/u)
        .refine(value => !/\$|%[A-Z_][A-Z0-9_]*%|:\/\/[^/\s]*@/iu.test(value)),
    )
    .max(64),
  files: z.array(relativePath).max(16).optional(),
  environment: z.array(environmentVariable).max(16).optional(),
  timeoutMs: z.number().int().min(100).max(300000).optional(),
  maxOutputBytes: z.number().int().min(1024).max(262144).optional(),
});
const command = setupProfileDirectCommandSchema;
const disabled = z.strictObject({ id, disabled: z.literal(true) });
const withIds = <T extends z.ZodType<{ id: string }>>(item: T) =>
  z
    .array(z.union([item, disabled]))
    .max(48)
    .superRefine((entries, ctx) => {
      const keys = new Set<string>();
      entries.forEach(({ id }, index) => {
        if (keys.has(id))
          ctx.addIssue({
            code: 'custom',
            path: [index, 'id'],
            message: 'Duplicate ID in this layer.',
          });
        keys.add(id);
      });
    });
const gitScope = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('computer') }),
  z.strictObject({
    kind: z.literal('pattern'),
    pattern: repositoryPatternSchema,
  }),
  z.strictObject({
    kind: z.literal('repository'),
    directory: setupProfilePathSchema,
  }),
]);
const worktree = z.discriminatedUnion('kind', [
  z.strictObject({
    id,
    name: label,
    scope: gitScope,
    branch: branch.optional(),
    kind: z.literal('builtin'),
  }),
  z.strictObject({
    id,
    name: label,
    scope: gitScope,
    branch: branch.optional(),
    kind: z.literal('external'),
    checkoutRoots: z.array(setupProfilePathSchema).min(1).max(8),
    create: command,
    remove: command,
    list: command,
    status: command.optional(),
  }),
]);
const branchTemplate = z.strictObject({
  id,
  name: label,
  scope: gitScope,
  template: branch,
});
export const setupProfileRecipeSchema = z.strictObject({
  id,
  name: label,
  repository: repo,
  directory: setupProfilePathSchema.optional(),
  provider: id.optional(),
  copy: z.array(relativePath).max(48).optional(),
  setup: z.array(command).max(12).optional(),
  cleanup: z.array(command).max(12).optional(),
  ports: z
    .array(z.string().regex(/^[A-Z_][A-Z0-9_]{0,63}$/))
    .max(8)
    .optional(),
});
export type SetupProfileRecipe = z.output<typeof setupProfileRecipeSchema>;
const integration = z.strictObject({
  id,
  provider: providerSchema,
  account: id.optional(),
  repository: repo.optional(),
  sessionId: z.uuid().optional(),
  hooks: z
    .array(
      z.strictObject({
        event: label,
        selector: label,
        matcher: z
          .enum(['startup', 'resume', 'clear', 'compact', ''])
          .optional(),
        command: setupProfileDirectCommandSchema.optional(),
      }),
    )
    .max(16)
    .optional(),
  tools: z
    .array(z.strictObject({ server: label, tool: label }))
    .max(32)
    .optional(),
});
const source = z
  .strictObject({
    id,
    name: label,
    device: id.optional(),
    targets: z
      .array(z.union([id, z.uuid(), externalSessionTargetSchema]))
      .max(32),
    destination: z.enum(['session', 'inbox']),
    kinds: z.array(externalSessionKindSchema).min(1).max(2).optional(),
    watcherDirectory: setupProfilePathSchema.optional(),
    watcher: command.optional(),
    titleGroup: externalSessionGroupSchema.optional(),
    startWithApp: z.boolean().optional(),
    eventsPerMinute: z.number().int().min(1).max(120).optional(),
  })
  .refine(entry => !!entry.device || !!entry.watcher, {
    path: ['device'],
    message: 'Bind the source to an Inbox device or declare a watcher.',
  })
  .refine(entry => entry.targets.length > 0 || !!entry.titleGroup, {
    path: ['targets'],
    message: 'Name at least one target or a group for title routing.',
  });
const inboxRuleScope = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('global') }),
  z.strictObject({
    kind: z.literal('project'),
    repository: repositoryPatternSchema,
  }),
]);
const inboxRule = z
  .strictObject({
    id,
    scope: inboxRuleScope,
    order: z.number().int().min(0).max(999),
    definition: inboxRuleFieldsSchema,
  })
  .refine(rule => rule.id === rule.definition.name, {
    path: ['definition', 'name'],
    message: 'Use the same stable ID as the Inbox rule name.',
  });
const limit = z.strictObject({
  id,
  provider: providerSchema,
  account: id.optional(),
  window: label,
  threshold: z.number().min(0).max(100),
  effect: z.enum(['warn', 'hold']),
});
export const setupProfileAutomationSchema = z.strictObject({
  id,
  adoptJob: z.uuid().optional(),
  name: label,
  timeZone: scheduledJobTimeZoneSchema,
  schedule: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u),
  directory: setupProfilePathSchema,
  provider: providerSchema.optional(),
  model: label.optional(),
  effort: label.optional(),
  task: z.discriminatedUnion('kind', [
    z.strictObject({
      kind: z.literal('workflow'),
      name: id,
      spec: relativePath.optional(),
    }),
    z.strictObject({ kind: z.literal('command'), command }),
    z.strictObject({ kind: z.literal('ritual'), name: id }),
  ]),
  check: command.optional(),
  maxRunsPerDay: z.number().int().min(1).max(24).optional(),
  desired: z.enum(['paused', 'active']).optional(),
  askFirst: z.boolean().optional(),
  mode: scheduledJobModeSchema.optional(),
  workspace: scheduledJobWorkspaceSchema.optional(),
  rules: z
    .array(scheduledJobRuleSchema.omit({ binding: true }))
    .max(scheduledJobLimits.rules)
    .optional(),
  permissions: scheduledJobPermissionsSchema.optional(),
});
export type SetupProfileAutomation = z.infer<
  typeof setupProfileAutomationSchema
>;

const ritual = z.strictObject({
  id,
  name: label,
  prompt: z.string().trim().min(1).max(4000),
});

export const setupProfileSessionControlSchema = z.strictObject({
  maxSessions: z.number().int().min(1).max(coordinatorGroupLimit).optional(),
  maxDepth: z.number().int().min(1).max(2).optional(),
  workers: z.enum(['read-only', 'ask']).optional(),
  wake: z.enum(['manual', 'ask']).optional(),
});

export const setupProfileDocumentSchema = z.strictObject({
  version: z.literal(1),
  include: z
    .strictObject({
      shared: relativePath.optional(),
      machine: relativePath.optional(),
    })
    .optional(),
  worktrees: withIds(worktree).optional(),
  branches: withIds(branchTemplate).optional(),
  recipes: withIds(setupProfileRecipeSchema).optional(),
  repositoryTrust: withIds(
    z.strictObject({
      id,
      pattern: repositoryPatternSchema,
      effect: z.enum(['allow', 'deny']),
    }),
  ).optional(),
  integrations: withIds(integration).optional(),
  externalMessages: withIds(source).optional(),
  sessionControl: setupProfileSessionControlSchema.optional(),
  toolPath: z
    .strictObject({ directories: toolPathDirectoriesSchema })
    .optional(),
  environment: setupProfileEnvironmentSchema.optional(),
  autonomy: setupProfileAutonomySchema.optional(),
  inbox: z
    .strictObject({
      defaultRoute: inboxSettingsSchema.shape.defaultRoute.optional(),
      rules: withIds(inboxRule).optional(),
    })
    .optional(),
  limits: withIds(limit).optional(),
  automations: withIds(setupProfileAutomationSchema).optional(),
  rituals: withIds(ritual).optional(),
  github: withIds(
    z.strictObject({
      id,
      repository: repo,
      checkout: setupProfilePathSchema.optional(),
    }),
  ).optional(),
});
export type SetupProfileDocument = z.output<typeof setupProfileDocumentSchema>;
export const setupProfileCollectionKeys = [
  'worktrees',
  'branches',
  'recipes',
  'repositoryTrust',
  'integrations',
  'externalMessages',
  'limits',
  'automations',
  'rituals',
  'github',
] as const;

export const setupProfileDeclarationSchema = z.strictObject({
  key: z.string().min(1).max(110),
  source: setupProfilePathSchema,
  field: z.string().min(1).max(140),
  label,
  revision: setupProfileDigestSchema,
  state: z.enum(['ordinary', 'pending', 'reviewed', 'masked', 'unsupported']),
  preview: z.string().max(300).optional(),
});
export const setupProfileReviewSchema = z.strictObject({
  instanceId: z.uuid().nullable(),
  path: setupProfilePathSchema,
  revision: setupProfileDigestSchema.nullable(),
  effectiveRevision: z.number().int().nonnegative(),
  status: z.enum([
    'absent',
    'candidate',
    'current',
    'changed',
    'invalid',
    'unsupported',
  ]),
  activePath: setupProfilePathSchema.nullable(),
  files: z
    .array(
      z.strictObject({
        layer: z.enum(['shared', 'machine', 'entry']),
        path: setupProfilePathSchema,
        revision: setupProfileDigestSchema,
      }),
    )
    .max(3),
  declarations: z.array(setupProfileDeclarationSchema).max(500),
  heldRepositoryDenials: z.array(repositoryPatternSchema).max(256).optional(),
  changes: z
    .array(
      z.strictObject({
        key: z.string().min(1).max(110),
        label,
        before: z.string().max(300).nullable(),
        after: z.string().max(300).nullable(),
        effect: z.enum(['add', 'update', 'remove', 'keep']),
      }),
    )
    .max(1000)
    .optional(),
  issues: z
    .array(
      z.strictObject({
        file: setupProfilePathSchema,
        field: z.string().max(140),
        line: z.number().int().positive().optional(),
        reason: z.string().max(300),
      }),
    )
    .max(20),
  warnings: z
    .array(
      z.strictObject({
        file: setupProfilePathSchema,
        field: z.string().max(140),
        reason: z.string().max(400),
      }),
    )
    .max(20)
    .optional(),
  routing: z.strictObject({
    desired: inboxSettingsSchema.shape.defaultRoute.nullable(),
    effective: inboxSettingsSchema.shape.defaultRoute,
    managed: z.boolean(),
    source: setupProfilePathSchema.nullable(),
    writesTo: setupProfilePathSchema.nullable(),
  }),
});
export type SetupProfileReview = z.output<typeof setupProfileReviewSchema>;
export type SetupProfileDeclaration = z.output<
  typeof setupProfileDeclarationSchema
>;

export const setupProfileLayerSchema = z.enum(['entry', 'machine', 'shared']);
export const setupProfileFragmentSchema = z.strictObject({
  layer: setupProfileLayerSchema,
  path: setupProfilePathSchema,
  text: z.string().max(65536),
});
export type SetupProfileFragment = z.output<typeof setupProfileFragmentSchema>;

const profileApplyFields = {
  file: setupProfilePathSchema,
  instanceId: z.uuid().nullable(),
  revision: setupProfileDigestSchema,
  effectiveRevision: z.number().int().nonnegative(),
  actionId: z.uuid(),
};

export const setupProfileInputSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('inspect'),
    file: setupProfilePathSchema.optional(),
  }),
  z.strictObject({
    action: z.literal('inspect-fragment'),
    instanceId: z.uuid(),
    revision: setupProfileDigestSchema,
    layer: setupProfileLayerSchema,
  }),
  z.strictObject({
    action: z.literal('edit-fragment'),
    instanceId: z.uuid(),
    revision: setupProfileDigestSchema,
    effectiveRevision: z.number().int().nonnegative(),
    layer: setupProfileLayerSchema,
    text: z.string().min(1).max(65536),
    actionId: z.uuid(),
  }),
  z.strictObject({
    action: z.literal('apply'),
    ...profileApplyFields,
  }),
  z.strictObject({
    action: z.literal('review-repository-denials'),
    ...profileApplyFields,
  }),
  z.strictObject({
    action: z.literal('edit-routing'),
    instanceId: z.uuid(),
    file: setupProfilePathSchema,
    revision: setupProfileDigestSchema,
    effectiveRevision: z.number().int().nonnegative(),
    route: inboxSettingsSchema.shape.defaultRoute,
    layer: z.enum(['machine', 'shared']),
    actionId: z.uuid(),
  }),
  z.strictObject({
    action: z.literal('save-as'),
    file: setupProfilePathSchema,
    instanceId: z.uuid(),
    effectiveRevision: z.number().int().nonnegative(),
    actionId: z.uuid(),
  }),
]);
export type SetupProfileInput = z.output<typeof setupProfileInputSchema>;
