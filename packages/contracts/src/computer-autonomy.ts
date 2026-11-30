import { z } from 'zod';

export const computerAutonomyLevelSchema = z.enum(['ask', 'auto', 'full']);
export type ComputerAutonomyLevel = z.infer<typeof computerAutonomyLevelSchema>;

export const computerAutonomyLevelLabels: Record<
  ComputerAutonomyLevel,
  string
> = {
  ask: 'Ask',
  auto: 'Auto',
  full: 'Full',
};

export const computerAutonomyLevelDescriptions: Record<
  ComputerAutonomyLevel,
  string
> = {
  ask: 'Nesvo asks before every decision, as it always has.',
  auto: 'Nesvo answers its own questions for you. Calls that can delete data or rewrite Git history still ask.',
  full: 'Nesvo resolves eligible destructive calls, and Full access counts as allowed where available. Human workflow gates stay with you.',
};

const levelRank: Record<ComputerAutonomyLevel, number> = {
  ask: 0,
  auto: 1,
  full: 2,
};

export const raisesAutonomy = (
  from: ComputerAutonomyLevel,
  to: ComputerAutonomyLevel,
): boolean => levelRank[to] > levelRank[from];

export const autonomyCategories = [
  {
    id: 'operation-approval',
    label: 'Operation approvals',
    description: 'Commands, file changes and tool calls a provider asks about.',
    policy: 'level',
    from: 'auto',
    answer: 'Allow once',
    stage: 'connected',
  },
  {
    id: 'worker-proposal',
    label: 'Worker proposals',
    description:
      'Workers a coordinator proposes and sessions it asks to adopt.',
    policy: 'level',
    from: 'auto',
    answer: 'Accept',
    stage: 'connected',
  },
  {
    id: 'plan-approval',
    label: 'Plans',
    description: 'Plans of plan-first sessions and workers.',
    policy: 'level',
    from: 'auto',
    answer: 'Approve the plan',
    stage: 'connected',
  },
  {
    id: 'session-control',
    label: 'Session control',
    description: 'Feedback a coordinator sends to a running child session.',
    policy: 'level',
    from: 'auto',
    answer: 'Accept',
    stage: 'connected',
  },
  {
    id: 'definition-approval',
    label: 'Definitions and commands',
    description:
      'Worktree recipes and providers, repository integrations and hooks, read-only grants and watcher commands. Repository content nobody reviewed waits for Full.',
    policy: 'level',
    from: 'auto',
    answer: 'Approve the exact content',
    stage: 'connected',
  },
  {
    id: 'profile-authority',
    label: 'Setup profile authority',
    description:
      'Profile entries withheld for review. Entries from a shared layer wait for Full.',
    policy: 'level',
    from: 'auto',
    answer: 'Approve the entry',
    stage: 'connected',
  },
  {
    id: 'configuration-change',
    label: 'Configuration changes',
    description:
      'Changes proposed by the assistant or a configuration device. Changes of authority wait for Full.',
    policy: 'level',
    from: 'auto',
    answer: 'Apply the previewed change',
    stage: 'connected',
  },
  {
    id: 'full-access',
    label: 'Full access',
    description:
      'The Full access switch and its confirmation for each session.',
    policy: 'level',
    from: 'full',
    answer: 'Confirm',
    stage: 'connected',
  },
  {
    id: 'result-acceptance',
    label: 'Result acceptance',
    description: 'Saved results that wait for your review.',
    policy: 'level',
    from: 'auto',
    answer: 'Accept the exact version',
    stage: 'connected',
  },
  {
    id: 'worker-merge',
    label: 'Worker merges',
    description: 'The branch of a worker whose result was accepted.',
    policy: 'level',
    from: 'auto',
    answer: 'Merge the reviewed commit',
    stage: 'connected',
  },
  {
    id: 'workflow-gate',
    label: 'Workflow gates',
    description: 'Human steps stay with the owner.',
    policy: 'hold',
    from: 'full',
    answer: 'Decide in the Inbox',
    stage: 'integration',
  },
  {
    id: 'gate-proposal',
    label: 'Rule and lesson proposals',
    description: 'Gate rules and lessons proposed after a run.',
    policy: 'level',
    from: 'auto',
    answer: 'Accept the proposal',
    stage: 'connected',
  },
  {
    id: 'automation-start',
    label: 'Automation starts',
    description: 'Automations that ask before each run.',
    policy: 'level',
    from: 'auto',
    answer: 'Start',
    stage: 'connected',
  },
  {
    id: 'import-checkout-merge',
    label: 'Import, checkout and merge',
    description:
      'Confirmations before importing conversations, checking out a pull request or merging its reviewed commit.',
    policy: 'level',
    from: 'auto',
    answer: 'Confirm',
    stage: 'connected',
  },
  {
    id: 'recovery-continue',
    label: 'Continue after a restart',
    description:
      'Workers and coordinators a host restart interrupted. One new message on the recorded thread, never a replay.',
    policy: 'level',
    from: 'full',
    answer: 'Continue',
    stage: 'connected',
  },
  {
    id: 'limit-hold',
    label: 'Budget and usage limits',
    description:
      'Limits you set keep holding at every level. Override this category to let work continue past a limit.',
    policy: 'hold',
    from: 'auto',
    answer: 'Continue past the limit',
    stage: 'connected',
  },
  {
    id: 'external-item',
    label: 'Inbox rule holds',
    description:
      'Items held by an Inbox rule keep waiting at every level. Override this category to release them.',
    policy: 'hold',
    from: 'auto',
    answer: 'Approve',
    stage: 'connected',
  },
  {
    id: 'workflow-launch',
    label: 'Workflow launches',
    description: 'A coordinator starts a workflow that is not pinned.',
    policy: 'level',
    from: 'auto',
    answer: 'Start the launch',
    stage: 'connected',
  },
  {
    id: 'launch-policy-change',
    label: 'Launch policy changes',
    description: 'A change of what coordinators may launch.',
    policy: 'level',
    from: 'full',
    answer: 'Apply the change',
    stage: 'connected',
  },
  {
    id: 'launch-limit-change',
    label: 'Launch limit changes',
    description: 'A change of how many sessions a launch may start.',
    policy: 'level',
    from: 'full',
    answer: 'Apply the change',
    stage: 'connected',
  },
  {
    id: 'pending-decision',
    label: 'Decisions answered by a device',
    description: 'A configuration device answers a waiting decision.',
    policy: 'level',
    from: 'auto',
    answer: 'Accept the answer',
    stage: 'integration',
  },
  {
    id: 'device-grant',
    label: 'Device grants',
    description: 'A configuration device asks for a wider grant.',
    policy: 'level',
    from: 'full',
    answer: 'Grant',
    stage: 'integration',
  },
  {
    id: 'watcher-command',
    label: 'Watcher commands',
    description: 'The command a watcher runs, approved by content.',
    policy: 'level',
    from: 'auto',
    answer: 'Approve the exact command',
    stage: 'integration',
  },
  {
    id: 'watcher-start',
    label: 'Watcher starts',
    description: 'Starting an approved watcher.',
    policy: 'level',
    from: 'auto',
    answer: 'Start',
    stage: 'integration',
  },
  {
    id: 'watcher-start-with-app',
    label: 'Watchers that start with Nesvo',
    description: 'Starting an approved watcher whenever Nesvo starts.',
    policy: 'level',
    from: 'auto',
    answer: 'Start',
    stage: 'integration',
  },
  {
    id: 'watcher-write-wake',
    label: 'Watchers that wake sessions',
    description: 'A watcher that may wake a session or write to it.',
    policy: 'level',
    from: 'full',
    answer: 'Allow',
    stage: 'integration',
  },
  {
    id: 'watcher-routing',
    label: 'Watcher routing',
    description: 'Where a watcher delivers what it finds.',
    policy: 'level',
    from: 'auto',
    answer: 'Apply the route',
    stage: 'integration',
  },
  {
    id: 'profile-repository',
    label: 'Repository profile sections',
    description: 'Settings a repository profile section asks for.',
    policy: 'level',
    from: 'full',
    answer: 'Approve the section',
    stage: 'integration',
  },
  {
    id: 'automation-definition',
    label: 'Automation definitions',
    description: 'An automation definition approved by content.',
    policy: 'level',
    from: 'auto',
    answer: 'Approve the exact definition',
    stage: 'connected',
  },
  {
    id: 'automation-outside-rules',
    label: 'Automation calls outside rules',
    description: 'A call an automation makes outside its allow rules.',
    policy: 'level',
    from: 'auto',
    answer: 'Allow once',
    stage: 'connected',
  },
  {
    id: 'automation-full-access',
    label: 'Full access for automations',
    description: 'An automation that asks to run with Full access.',
    policy: 'level',
    from: 'full',
    answer: 'Confirm',
    stage: 'connected',
  },
  {
    id: 'step-full-access',
    label: 'Full access for workflow steps',
    description: 'A workflow step that asks to run with Full access.',
    policy: 'level',
    from: 'full',
    answer: 'Confirm',
    stage: 'integration',
  },
] as const satisfies readonly {
  id: string;
  label: string;
  description: string;
  policy: 'level' | 'hold';
  from: 'auto' | 'full';
  answer: string;
  stage: 'connected' | 'integration';
}[];

export type AutonomyCategory = (typeof autonomyCategories)[number]['id'];
export const autonomyCategorySchema = z.enum(
  autonomyCategories.map(category => category.id) as [
    AutonomyCategory,
    ...AutonomyCategory[],
  ],
);
export const autonomyCategory = (id: AutonomyCategory) =>
  autonomyCategories.find(category => category.id === id)!;

const pathSchema = z.string().min(1).max(4096);
const workflowNameSchema = z.string().trim().min(1).max(200);

export const autonomyScopeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('computer') }),
  z.strictObject({ kind: z.literal('project'), root: pathSchema }),
  z.strictObject({ kind: z.literal('workflow'), name: workflowNameSchema }),
  z.strictObject({ kind: z.literal('automation'), automationId: z.uuid() }),
  z.strictObject({ kind: z.literal('session'), sessionId: z.uuid() }),
]);
export type AutonomyScope = z.infer<typeof autonomyScopeSchema>;

export const autonomyScopeLabels: Record<AutonomyScope['kind'], string> = {
  computer: 'This computer',
  project: 'Project',
  workflow: 'Workflow',
  automation: 'Automation',
  session: 'Session',
};

const scopeRank: Record<AutonomyScope['kind'], number> = {
  computer: 0,
  project: 1,
  workflow: 2,
  automation: 3,
  session: 4,
};

export const autonomyOverrideLimit = 200;
export const autonomyOverrideSchema = z.strictObject({
  id: z.uuid(),
  scope: autonomyScopeSchema,
  category: autonomyCategorySchema.nullable(),
  level: computerAutonomyLevelSchema,
  createdAt: z.iso.datetime(),
});
export type AutonomyOverride = z.infer<typeof autonomyOverrideSchema>;

export const autonomySourceSchema = z.enum([
  'default',
  'desktop',
  'cli',
  'mcp',
  'profile',
  'device',
]);
export type AutonomySource = z.infer<typeof autonomySourceSchema>;

export const autonomyRiskSchema = z.enum([
  'normal',
  'destructive',
  'escalated',
]);
export type AutonomyRisk = z.infer<typeof autonomyRiskSchema>;

export const autonomySubjectSchema = z.strictObject({
  project: pathSchema.nullable().optional(),
  workflow: workflowNameSchema.nullable().optional(),
  automationId: z.uuid().nullable().optional(),
  sessionId: z.uuid().nullable().optional(),
});
export type AutonomySubject = z.infer<typeof autonomySubjectSchema>;

export type AutonomyPolicy = {
  level: ComputerAutonomyLevel;
  overrides: readonly Pick<AutonomyOverride, 'scope' | 'category' | 'level'>[];
};

export type AutonomyVerdict = {
  outcome: 'ask' | 'allow';
  level: ComputerAutonomyLevel;
  scope: AutonomyScope;
  category: AutonomyCategory | null;
};

const samePath = (left: string, right: string) => {
  const normal = (value: string) =>
    value.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase();
  return normal(left) === normal(right);
};

const scopeMatches = (scope: AutonomyScope, subject: AutonomySubject) => {
  if (scope.kind === 'computer') return true;
  if (scope.kind === 'project')
    return !!subject.project && samePath(scope.root, subject.project);
  if (scope.kind === 'workflow') return scope.name === subject.workflow;
  if (scope.kind === 'automation')
    return scope.automationId === subject.automationId;
  return scope.sessionId === subject.sessionId;
};

export function resolveAutonomy(
  policy: AutonomyPolicy,
  decision: {
    category: AutonomyCategory;
    subject?: AutonomySubject;
    risk?: AutonomyRisk;
  },
): AutonomyVerdict {
  const subject = decision.subject ?? {};
  let winner: AutonomyPolicy['overrides'][number] | null = null;
  let best = -1;
  for (const override of policy.overrides) {
    if (override.category && override.category !== decision.category) continue;
    if (!scopeMatches(override.scope, subject)) continue;
    const rank =
      scopeRank[override.scope.kind] * 2 + (override.category ? 1 : 0);
    if (rank > best) {
      best = rank;
      winner = override;
    }
  }
  const level = winner?.level ?? policy.level;
  const base = {
    level,
    scope: winner?.scope ?? ({ kind: 'computer' } as const),
    category: winner?.category ?? null,
  };
  if (level === 'ask' || decision.category === 'workflow-gate')
    return { ...base, outcome: 'ask' };
  if (
    autonomyCategory(decision.category).policy === 'hold' &&
    !winner?.category
  )
    return { ...base, outcome: 'ask' };
  if (
    level === 'auto' &&
    ((decision.risk && decision.risk !== 'normal') ||
      autonomyCategory(decision.category).from === 'full')
  )
    return { ...base, outcome: 'ask' };
  return { ...base, outcome: 'allow' };
}

export const autonomyTargetModes = {
  auto: { 'Claude Code': 'auto', Codex: 'supervised' },
  full: { 'Claude Code': 'full-access', Codex: 'full-access' },
} as const;

export const autonomyResolutionSchema = z.strictObject({
  id: z.uuid(),
  key: z.string().min(1).max(600),
  category: autonomyCategorySchema,
  level: computerAutonomyLevelSchema,
  scope: autonomyScopeSchema,
  answer: z.string().min(1).max(200),
  summary: z.string().min(1).max(500),
  sessionId: z.uuid().nullable(),
  status: z.enum(['resolving', 'resolved', 'failed']),
  detail: z.string().max(500).nullable(),
  more: z.string().max(4000).nullable(),
  undo: z.string().max(200).nullable(),
  createdAt: z.iso.datetime(),
});
export type AutonomyResolution = z.infer<typeof autonomyResolutionSchema>;

export const autonomyNoteSchema = z.strictObject({
  source: z.string().min(1).max(4096),
  message: z.string().min(1).max(500),
});

export const computerAutonomySchema = z.strictObject({
  revision: z.number().int().nonnegative(),
  level: computerAutonomyLevelSchema,
  overrides: z.array(autonomyOverrideSchema).max(autonomyOverrideLimit),
  source: autonomySourceSchema,
  updatedAt: z.iso.datetime().nullable(),
  resolvedToday: z.number().int().nonnegative(),
  notDeliveredToday: z.number().int().nonnegative().default(0),
  waiting: z.number().int().nonnegative(),
  notes: z.array(autonomyNoteSchema).max(8),
});
export type ComputerAutonomy = z.infer<typeof computerAutonomySchema>;

export const defaultComputerAutonomy: ComputerAutonomy = {
  revision: 0,
  level: 'ask',
  overrides: [],
  source: 'default',
  updatedAt: null,
  resolvedToday: 0,
  notDeliveredToday: 0,
  waiting: 0,
  notes: [],
};

const viaSchema = z.enum(['desktop', 'cli', 'mcp']).default('desktop');

export const computerAutonomyInputSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('read') }),
  z.strictObject({
    action: z.literal('set-level'),
    level: computerAutonomyLevelSchema,
    via: viaSchema,
  }),
  z.strictObject({
    action: z.literal('set-override'),
    scope: autonomyScopeSchema,
    category: autonomyCategorySchema.nullable(),
    level: computerAutonomyLevelSchema,
    via: viaSchema,
  }),
  z.strictObject({
    action: z.literal('remove-override'),
    id: z.uuid(),
    via: viaSchema,
  }),
  z.strictObject({
    action: z.literal('resolve-waiting'),
    via: viaSchema,
  }),
  z.strictObject({
    action: z.literal('apply-to-sessions'),
    via: viaSchema,
  }),
  z.strictObject({
    action: z.literal('decide'),
    category: z.enum(['import-checkout-merge', 'definition-approval']),
    key: z.string().min(1).max(400),
    summary: z.string().trim().min(1).max(200),
    subject: autonomySubjectSchema.optional(),
  }),
  z.strictObject({
    action: z.literal('history'),
    limit: z.number().int().min(1).max(200).default(50),
    before: z.iso.datetime().optional(),
    category: autonomyCategorySchema.optional(),
  }),
]);
export type ComputerAutonomyInput = z.input<typeof computerAutonomyInputSchema>;

export const autonomySessionOutcomeSchema = z.strictObject({
  sessionId: z.uuid(),
  title: z.string().max(200),
  mode: z.string().max(40).nullable(),
  reason: z.string().max(300).nullable(),
});

export const computerAutonomyResultSchema = z.strictObject({
  autonomy: computerAutonomySchema,
  history: z.array(autonomyResolutionSchema).max(200).optional(),
  resolved: z.number().int().nonnegative().optional(),
  verdict: z.enum(['ask', 'allow']).optional(),
  sessions: z.array(autonomySessionOutcomeSchema).max(500).optional(),
});
export type ComputerAutonomyResult = z.infer<
  typeof computerAutonomyResultSchema
>;

export const autonomyClientCredentialSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('operator'),
    proof: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  }),
  z.strictObject({
    kind: z.literal('device'),
    token: z.string().min(40).max(200),
  }),
]);
export const autonomyClientRequestSchema = z.strictObject({
  credential: autonomyClientCredentialSchema,
  command: computerAutonomyInputSchema,
});
export const autonomyClientReplySchema = z.discriminatedUnion('ok', [
  z.strictObject({ ok: z.literal(true), result: computerAutonomyResultSchema }),
  z.strictObject({
    ok: z.literal(false),
    code: z.enum(['invalid-request', 'unauthorized', 'unavailable', 'busy']),
    message: z.string().max(500),
  }),
]);
export type AutonomyClientReply = z.infer<typeof autonomyClientReplySchema>;

export const setupProfileAutonomySchema = z.strictObject({
  level: computerAutonomyLevelSchema.optional(),
  overrides: z
    .array(
      z.strictObject({
        scope: autonomyScopeSchema,
        category: autonomyCategorySchema.optional(),
        level: computerAutonomyLevelSchema,
      }),
    )
    .max(48)
    .optional(),
});
export type SetupProfileAutonomy = z.infer<typeof setupProfileAutonomySchema>;
