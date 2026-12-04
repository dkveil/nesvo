import { z } from 'zod';
import { promptSkillSchema } from '../skills';
import { stepNameSchema } from '../workflows/definitions';
import {
  agentTaskSettingsShape,
  enforceAgentTaskRules,
} from '../workflows/agent-task';
import { claudeModelSchema } from '../sessions';
import {
  allowPatternSchema,
  automationPermissionNames,
} from '../claude-autonomy';
import {
  SCHEDULE_TIME_PATTERN,
  SCHEDULED_JOB_MAX_INTERVAL_MINUTES,
  SCHEDULED_JOB_MIN_INTERVAL_MINUTES,
  canonicalizeTimeZone,
  isValidTimeZone,
} from './schedule';

export {
  SCHEDULE_TIME_PATTERN,
  SCHEDULED_JOB_MAX_INTERVAL_MINUTES,
  SCHEDULED_JOB_MIN_INTERVAL_MINUTES,
  ScheduleError,
  assertValidSchedule,
  canonicalizeTimeZone,
  collapseMissed,
  describeSchedule,
  isValidTimeZone,
  nextOccurrence,
  previewOccurrences,
  type MissedOccurrences,
  type ScheduleErrorCode,
  type ScheduleRule,
} from './schedule';

export const scheduledJobLimits = {
  name: 80,
  prompt: 8000,
  directory: 4096,
  model: 200,
  effort: 50,
  jobs: 200,
  runPage: 100,
  cursor: 512,
  minTimeoutMinutes: 5,
  maxTimeoutMinutes: 120,
  defaultTimeoutMinutes: 30,
  defaultDailyRunCap: 3,
  maxDailyRunCap: 24,
  checkTimeoutMs: 10_000,
  checkOutputBytes: 64 * 1024,
  rules: 50,
  ruleUses: 50,
  refusals: 20,
} as const;

const timeSchema = z.string().regex(SCHEDULE_TIME_PATTERN);

export const scheduledJobScheduleSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('daily'), time: timeSchema }),
  z.strictObject({ kind: z.literal('weekdays'), time: timeSchema }),
  z.strictObject({
    kind: z.literal('weekly'),
    weekday: z.number().int().min(0).max(6),
    time: timeSchema,
  }),
  z.strictObject({
    kind: z.literal('interval'),
    minutes: z
      .number()
      .int()
      .min(SCHEDULED_JOB_MIN_INTERVAL_MINUTES)
      .max(SCHEDULED_JOB_MAX_INTERVAL_MINUTES),
    anchorAt: z.iso.datetime(),
  }),
]);

export const scheduledJobProviderSchema = z.enum(['claude', 'codex']);
export const scheduledJobModeSchema = z.enum([
  'read-only',
  'accept-edits',
  'auto',
  'supervised',
  'full-access',
]);
export const scheduledJobProviderModes = {
  claude: ['read-only', 'supervised', 'accept-edits', 'auto', 'full-access'],
  codex: ['read-only', 'supervised', 'full-access'],
} as const satisfies Record<
  z.infer<typeof scheduledJobProviderSchema>,
  readonly z.infer<typeof scheduledJobModeSchema>[]
>;
export const scheduledJobWorkspaceSchema = z.enum([
  'worktree',
  'repository',
  'self-managed',
]);
export const scheduledJobConcurrencySchema = z.enum(['skip', 'queue']);
const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
export const scheduledJobRuleSchema = allowPatternSchema.extend({
  binding: sha256Schema.optional(),
  deny: z.literal(true).optional(),
});
export const scheduledJobPermissionNames = automationPermissionNames;
export const scheduledJobPermissionLabels = {
  pushBranches: 'Can push branches',
  forcePush: 'Can force push',
  pushDefaultBranch: 'Can push to the default branch',
  anyGitCommand: 'Any Git command',
  publishExternally: 'Can publish comments and reviews',
} as const satisfies Record<
  (typeof scheduledJobPermissionNames)[number],
  string
>;

export const forcePushCoveredBy = (
  permissions: { forcePush?: boolean },
  pattern: string,
): 'forcePush' | null => {
  const body = /^Bash\((.*)\)$/s.exec(pattern.trim())?.[1] ?? pattern.trim();
  return /^git push\b/.test(body) &&
    /\s(?:--force|-f\b|\+)/.test(body) &&
    !permissions.forcePush
    ? 'forcePush'
    : null;
};

export const shellDenyWarning = (
  rules: readonly { tool: string; pattern: string; deny?: boolean }[],
  permissions: { forcePush?: boolean },
): string | null => {
  const denials = rules.filter(rule => rule.deny && rule.tool === 'Bash');
  if (!denials.length) return null;
  const covered = denials.find(rule =>
    forcePushCoveredBy(permissions, rule.pattern),
  );
  return (
    'A shell deny rule also refuses any command that could hide a matching call, such as variables in command position, eval, sh -c or xargs.' +
    (covered
      ? ` "${scheduledJobPermissionLabels.forcePush}" is off and already refuses force pushes, so ${covered.pattern.length > 120 ? covered.pattern.slice(0, 119) + '…' : covered.pattern} may not be needed.`
      : '')
  );
};

export const scheduledJobPermissionsSchema = z.strictObject({
  pushBranches: z.boolean().default(false),
  forcePush: z.boolean().default(false),
  pushDefaultBranch: z.boolean().default(false),
  anyGitCommand: z.boolean().default(false),
  publishExternally: z.boolean().optional(),
});
export const scheduledJobTimeZoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine(isValidTimeZone, 'Use an IANA time zone such as Europe/Warsaw.')
  .transform(canonicalizeTimeZone);

export const scheduledJobWorkflowSchema = z.strictObject({
  name: stepNameSchema,
  specPath: z.string().min(1).max(scheduledJobLimits.directory),
});

export const scheduledJobChangeTriggerSchema = z.strictObject({
  argv: z
    .tuple([
      z
        .string()
        .trim()
        .min(1)
        .max(4096)
        .regex(/^[^\u0000-\u001f\u007f]+$/),
    ])
    .rest(
      z
        .string()
        .max(4096)
        .regex(/^[^\u0000]*$/),
    )
    .refine(
      argv => argv.length <= 32 && argv.join('\u0000').length <= 8192,
      'Use up to 32 arguments and 8,192 characters in total.',
    ),
  dailyRunCap: z
    .number()
    .int()
    .min(1)
    .max(scheduledJobLimits.maxDailyRunCap)
    .default(scheduledJobLimits.defaultDailyRunCap),
  askFirst: z.boolean().default(true),
});

export const scheduledJobPullRequestReviewSchema = z.strictObject({
  profileId: z.uuid(),
});

const scheduledJobRedCiSchema = z.strictObject({
  dailyRunCap: scheduledJobChangeTriggerSchema.shape.dailyRunCap,
});

export const scheduledJobReportSchema = z.string().max(4000);
const scheduledJobChangesSchema = z.strictObject({
  added: z.array(z.string().max(200)).max(20),
  resolved: z.array(z.string().max(200)).max(20),
  summaryChanged: z.boolean(),
});

const scheduledJobCheckSchema = z.strictObject({
  at: z.iso.datetime(),
  status: z.enum(['changed', 'unchanged', 'failed']),
  detail: z.string().max(160).optional(),
});

export const scheduledJobApprovalSchema = z.strictObject({
  state: z.enum(['approved', 'withheld']),
  hash: sha256Schema,
  approvedHash: sha256Schema.nullable(),
  approvedAt: z.iso.datetime().nullable(),
  approvedBy: z.enum(['owner', 'profile', 'policy']).nullable(),
  reason: z.string().max(300).optional(),
});
export const scheduledJobNoticeSchema = z.strictObject({
  id: z.uuid(),
  at: z.iso.datetime(),
  message: z.string().min(1).max(300),
});
export const scheduledJobRuleUseSchema = z.strictObject({
  tool: z.string().min(1).max(200),
  pattern: z.string().min(1).max(4200),
  count: z.number().int().positive(),
  example: z.string().max(300).optional(),
});
export const scheduledJobRefusalSchema = z.strictObject({
  at: z.iso.datetime(),
  tool: z.string().min(1).max(200),
  summary: z.string().max(300),
  allowedBy: z.string().min(1).max(400),
  outcome: z.enum(['refused', 'allowed-once', 'always-allowed']),
  decidedBy: z.enum(['owner', 'policy']).optional(),
});

const scheduledJobPendingStartSchema = z.strictObject({
  id: z.uuid(),
  at: z.iso.datetime(),
  scheduledFor: z.iso.datetime(),
  missedCount: z.number().int().min(0),
});

export const scheduledPromptTaskSchema = z
  .strictObject({
    skills: agentTaskSettingsShape.skills,
    mcp: agentTaskSettingsShape.mcp,
    hooks: agentTaskSettingsShape.hooks,
    session_control: agentTaskSettingsShape.session_control,
    criteria: agentTaskSettingsShape.criteria,
    verifier: agentTaskSettingsShape.verifier,
    attempts: agentTaskSettingsShape.attempts,
    outputs: agentTaskSettingsShape.outputs,
  })
  .superRefine((value, context) =>
    enforceAgentTaskRules(
      { ...value, runs_in: 'new', mode: 'read-only' },
      context,
    ),
  );

const scheduledJobDefinitionShape = {
  name: z
    .string()
    .trim()
    .min(1)
    .max(scheduledJobLimits.name)
    .regex(/^[^\u0000-\u001f\u007f]+$/),
  prompt: z
    .string()
    .trim()
    .max(scheduledJobLimits.prompt)
    .regex(/^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/),
  promptSkill: promptSkillSchema.optional(),
  agentTask: scheduledPromptTaskSchema.optional(),
  directory: z.string().trim().max(scheduledJobLimits.directory),
  provider: scheduledJobProviderSchema,
  model: z.string().trim().min(1).max(scheduledJobLimits.model),
  effort: z.string().trim().min(1).max(scheduledJobLimits.effort).nullable(),
  mode: scheduledJobModeSchema.default('read-only'),
  schedule: scheduledJobScheduleSchema,
  timeZone: scheduledJobTimeZoneSchema.default(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  ),
  active: z.boolean(),
  timeoutMinutes: z
    .number()
    .int()
    .min(scheduledJobLimits.minTimeoutMinutes)
    .max(scheduledJobLimits.maxTimeoutMinutes)
    .default(scheduledJobLimits.defaultTimeoutMinutes),
  workflow: scheduledJobWorkflowSchema.nullable().default(null),
  changeTrigger: scheduledJobChangeTriggerSchema.optional(),
  pullRequestReview: scheduledJobPullRequestReviewSchema.optional(),
  browser: z.literal(true).optional(),
  redCi: scheduledJobRedCiSchema.optional(),
  workspace: scheduledJobWorkspaceSchema.default('worktree'),
  rules: z
    .array(scheduledJobRuleSchema)
    .max(scheduledJobLimits.rules)
    .default([]),
  permissions: scheduledJobPermissionsSchema.default({
    pushBranches: false,
    forcePush: false,
    pushDefaultBranch: false,
    anyGitCommand: false,
  }),
  concurrency: scheduledJobConcurrencySchema.default('skip'),
};

export const scheduledJobTaskSchema = z.strictObject({
  prompt: scheduledJobDefinitionShape.prompt,
  promptSkill: scheduledJobDefinitionShape.promptSkill,
  agentTask: scheduledJobDefinitionShape.agentTask,
  provider: scheduledJobDefinitionShape.provider,
  model: scheduledJobDefinitionShape.model,
  effort: scheduledJobDefinitionShape.effort,
  mode: scheduledJobDefinitionShape.mode,
});
export type ScheduledJobTask = z.infer<typeof scheduledJobTaskSchema>;
export const scheduledJobTaskOf = (
  definition: ScheduledJobTask,
): ScheduledJobTask => ({
  prompt: definition.prompt,
  ...(definition.promptSkill ? { promptSkill: definition.promptSkill } : {}),
  ...(definition.agentTask ? { agentTask: definition.agentTask } : {}),
  provider: definition.provider,
  model: definition.model,
  effort: definition.effort,
  mode: definition.mode,
});

const enforceRitualRules = (
  value: z.infer<z.ZodObject<typeof scheduledJobDefinitionShape>>,
  context: z.RefinementCtx,
) => {
  const issue = (field: string, message: string) =>
    context.addIssue({ code: 'custom', path: [field], message });
  if (value.agentTask) {
    if (value.workflow || value.pullRequestReview || value.redCi)
      issue('agentTask', 'Agent task settings require a session prompt.');
    if (!value.directory)
      issue('directory', 'Choose a folder for the agent task.');
    if (value.agentTask.session_control && value.mode === 'read-only')
      issue(
        'agentTask',
        'Choose a mode that allows this agent task to use Session control.',
      );
  }
  if (
    value.promptSkill &&
    (value.pullRequestReview || (value.workflow && !value.browser))
  )
    issue('promptSkill', 'Choose a skill for a prompt that starts a session.');
  if (
    !(scheduledJobProviderModes[value.provider] as readonly string[]).includes(
      value.mode,
    )
  )
    issue('mode', 'Choose an access mode for the selected provider.');
  if (value.mode !== 'read-only') {
    if (value.pullRequestReview || value.browser)
      issue(
        'mode',
        'Pull request reviews and browser workflows run read-only.',
      );
    if (!value.directory && !value.redCi && value.active)
      issue(
        'directory',
        value.workspace === 'worktree'
          ? 'Choose a repository checkout for the worktree.'
          : 'Choose the repository folder for this automation.',
      );
  }
  if (value.rules.length && value.mode === 'read-only')
    issue('rules', 'Rules apply to modes that can edit files or run commands.');
  if (
    new Set(
      value.rules.map(
        rule => `${rule.deny === true}\u0000${rule.tool}\u0000${rule.pattern}`,
      ),
    ).size !== value.rules.length
  )
    issue('rules', 'Remove the repeated rule.');
  if (
    (value.permissions.forcePush || value.permissions.pushDefaultBranch) &&
    !value.permissions.pushBranches
  )
    issue('permissions', 'Turn on Can push branches first.');
  if (value.redCi && value.workspace !== 'worktree')
    issue('workspace', 'Red CI runs in a managed worktree.');
  if (value.browser && value.pullRequestReview)
    issue(
      'browser',
      'Browser access applies to a session prompt or a workflow, not to pull request reviews.',
    );
  if (
    value.redCi &&
    (value.mode === 'read-only' ||
      value.changeTrigger ||
      value.workflow ||
      value.pullRequestReview ||
      value.browser)
  )
    issue(
      'redCi',
      'Red CI requires a writable session prompt without another trigger.',
    );
};

type ProviderRuleSubject = {
  provider: z.infer<typeof scheduledJobProviderSchema>;
  model: string;
  effort: string | null;
};

const enforceProviderRules = (
  value: ProviderRuleSubject,
  context: z.RefinementCtx,
) => {
  if (value.provider !== 'claude') return;
  if (!claudeModelSchema.safeParse(value.model).success)
    context.addIssue({
      code: 'custom',
      path: ['model'],
      message: 'Unsupported Claude Code model',
    });
  if (value.effort !== null)
    context.addIssue({
      code: 'custom',
      path: ['effort'],
      message: 'Effort applies to Codex only',
    });
};

const enforcePromptRule = (
  value: { prompt: string; workflow: unknown; pullRequestReview?: unknown },
  context: z.RefinementCtx,
) => {
  if (value.prompt === '' && !value.workflow && !value.pullRequestReview)
    context.addIssue({
      code: 'custom',
      path: ['prompt'],
      message: 'Enter a prompt.',
    });
  if (value.workflow && value.pullRequestReview)
    context.addIssue({
      code: 'custom',
      path: ['pullRequestReview'],
      message: 'An automation runs either a workflow or pull request reviews.',
    });
};

const enforceReviewFolder = (
  value: { pullRequestReview?: unknown; directory: string },
  context: z.RefinementCtx,
) => {
  if (value.pullRequestReview && !value.directory)
    context.addIssue({
      code: 'custom',
      path: ['directory'],
      message: 'Choose a checkout of the repository to review.',
    });
};

const enforceTriggerFolder = (
  value: { changeTrigger?: unknown; directory: string },
  context: z.RefinementCtx,
) => {
  if (value.changeTrigger && !value.directory)
    context.addIssue({
      code: 'custom',
      path: ['directory'],
      message: 'Choose a folder for the check command.',
    });
};

const idSchema = z.uuid();
const revisionSchema = z.number().int().positive();

export const scheduledJobDefinitionSchema = z
  .strictObject(scheduledJobDefinitionShape)
  .superRefine(enforceProviderRules)
  .superRefine(enforcePromptRule)
  .superRefine(enforceTriggerFolder)
  .superRefine(enforceReviewFolder)
  .superRefine(enforceRitualRules);

export const scheduledJobSchema = z
  .strictObject({
    id: idSchema,
    revision: revisionSchema,
    ...scheduledJobDefinitionShape,
    lastCheck: scheduledJobCheckSchema.optional(),
    pendingStart: scheduledJobPendingStartSchema.optional(),
    profileOwnership: z.enum(['managed', 'withheld']).optional(),
    approval: scheduledJobApprovalSchema.optional(),
    notice: scheduledJobNoticeSchema.optional(),
    nextRunAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .superRefine(enforceProviderRules)
  .superRefine(enforcePromptRule)
  .superRefine(enforceTriggerFolder)
  .superRefine(enforceReviewFolder)
  .superRefine(enforceRitualRules);

export const scheduledJobRunStatusSchema = z.enum([
  'starting',
  'running',
  'completed',
  'failed',
  'stopped',
  'interrupted',
  'skipped',
  'unavailable',
]);
export const scheduledJobRunReasonSchema = z.enum([
  'missed',
  'overlap',
  'busy',
  'limit',
  'folder',
  'catalog',
  'timeout',
  'restart',
  'approval',
  'access',
  'skill',
]);

export const scheduledJobRunSchema = z
  .strictObject({
    id: idSchema,
    scheduledJobId: idSchema,
    scheduledFor: z.iso.datetime().nullable(),
    trigger: z.enum(['schedule', 'manual']),
    status: scheduledJobRunStatusSchema,
    reason: scheduledJobRunReasonSchema.nullable(),
    missedCount: z.number().int().min(0),
    sessionId: idSchema.nullable(),
    runId: idSchema.nullable(),
    workflowRunId: idSchema.nullable().default(null),
    reviewId: idSchema.nullable(),
    resetAt: z.iso.datetime().nullable(),
    startedAt: z.iso.datetime().nullable(),
    finishedAt: z.iso.datetime().nullable(),
    detail: z.string().max(400).optional(),
    report: scheduledJobReportSchema.optional(),
    changes: scheduledJobChangesSchema.optional(),
    mode: scheduledJobModeSchema.optional(),
    workspace: scheduledJobWorkspaceSchema.optional(),
    approvedHash: sha256Schema.optional(),
    ruleUses: z
      .array(scheduledJobRuleUseSchema)
      .max(scheduledJobLimits.ruleUses)
      .optional(),
    choicesUsed: z
      .array(z.enum(scheduledJobPermissionNames))
      .max(scheduledJobPermissionNames.length)
      .optional(),
    refusals: z
      .array(scheduledJobRefusalSchema)
      .max(scheduledJobLimits.refusals)
      .optional(),
  })
  .superRefine((value, context) => {
    if ((value.trigger === 'manual') !== (value.scheduledFor === null))
      context.addIssue({
        code: 'custom',
        path: ['scheduledFor'],
        message: 'Only manual runs omit the scheduled time',
      });
  });

export const listScheduledJobsSchema = z.strictObject({});

export const saveScheduledJobSchema = z
  .strictObject({
    id: idSchema,
    expectedRevision: revisionSchema.nullable(),
    ...scheduledJobDefinitionShape,
  })
  .superRefine(enforceProviderRules)
  .superRefine(enforcePromptRule)
  .superRefine(enforceTriggerFolder)
  .superRefine(enforceReviewFolder)
  .superRefine(enforceRitualRules);

export const setScheduledJobActiveSchema = z.strictObject({
  id: idSchema,
  expectedRevision: revisionSchema,
  active: z.boolean(),
});

export const resolveScheduledJobSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('approve'),
    id: idSchema,
    expectedRevision: revisionSchema,
    hash: sha256Schema,
  }),
  z.strictObject({
    action: z.literal('acknowledge-notice'),
    id: idSchema,
    noticeId: idSchema,
  }),
]);

export const deleteScheduledJobSchema = z.strictObject({
  id: idSchema,
  expectedRevision: revisionSchema,
});

export const runScheduledJobNowSchema = z.strictObject({
  id: idSchema,
  requestId: idSchema,
});

export const decideScheduledJobStartSchema = z.strictObject({
  id: idSchema,
  pendingId: idSchema,
  decision: z.enum(['start', 'skip']),
});

export const listScheduledJobRunsSchema = z.strictObject({
  scheduledJobId: idSchema,
  cursor: z
    .string()
    .min(1)
    .max(scheduledJobLimits.cursor)
    .nullable()
    .default(null),
  limit: z.number().int().min(1).max(scheduledJobLimits.runPage).default(20),
});

export const scheduledJobListSchema = z.strictObject({
  scheduledJobs: z.array(scheduledJobSchema).max(scheduledJobLimits.jobs),
});

export const scheduledJobRunPageSchema = z.strictObject({
  runs: z.array(scheduledJobRunSchema).max(scheduledJobLimits.runPage),
  nextCursor: z.string().min(1).max(scheduledJobLimits.cursor).nullable(),
});

export const scheduledJobSessionOriginSchema = z.strictObject({
  kind: z.literal('scheduled-job'),
  scheduledJobId: idSchema,
  runId: idSchema,
});

export type ScheduledJobMode = z.infer<typeof scheduledJobModeSchema>;
export type ScheduledJobWorkspace = z.infer<typeof scheduledJobWorkspaceSchema>;
export type ScheduledJobConcurrency = z.infer<
  typeof scheduledJobConcurrencySchema
>;
export type ScheduledJobRule = z.infer<typeof scheduledJobRuleSchema>;
export type ScheduledJobPermissions = z.infer<
  typeof scheduledJobPermissionsSchema
>;
export type ScheduledJobPermissionName =
  (typeof scheduledJobPermissionNames)[number];
export type ScheduledJobApproval = z.infer<typeof scheduledJobApprovalSchema>;
export type ScheduledJobRuleUse = z.infer<typeof scheduledJobRuleUseSchema>;
export type ScheduledJobRefusal = z.infer<typeof scheduledJobRefusalSchema>;
export type ResolveScheduledJobInput = z.infer<
  typeof resolveScheduledJobSchema
>;
export type ScheduledJobWorkflow = z.infer<typeof scheduledJobWorkflowSchema>;
export type ScheduledJobSchedule = z.infer<typeof scheduledJobScheduleSchema>;
export type ScheduledJobDefinition = z.infer<
  typeof scheduledJobDefinitionSchema
>;
export type ScheduledJob = z.infer<typeof scheduledJobSchema>;
export type ScheduledJobRun = z.infer<typeof scheduledJobRunSchema>;
export type ScheduledJobRunStatus = z.infer<typeof scheduledJobRunStatusSchema>;
export type ScheduledJobRunReason = z.infer<typeof scheduledJobRunReasonSchema>;
export type ListScheduledJobsInput = z.infer<typeof listScheduledJobsSchema>;
export type SaveScheduledJobInput = z.input<typeof saveScheduledJobSchema>;
export type SetScheduledJobActiveInput = z.infer<
  typeof setScheduledJobActiveSchema
>;
export type DeleteScheduledJobInput = z.infer<typeof deleteScheduledJobSchema>;
export type RunScheduledJobNowInput = z.infer<typeof runScheduledJobNowSchema>;
export type DecideScheduledJobStartInput = z.infer<
  typeof decideScheduledJobStartSchema
>;
export type ListScheduledJobRunsInput = z.input<
  typeof listScheduledJobRunsSchema
>;
export type ScheduledJobList = z.infer<typeof scheduledJobListSchema>;
export type ScheduledJobRunPage = z.infer<typeof scheduledJobRunPageSchema>;
export type ScheduledJobSessionOrigin = z.infer<
  typeof scheduledJobSessionOriginSchema
>;
