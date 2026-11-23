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
  full: 'Nothing asks. Destructive calls run too, and Full access counts as allowed on this computer.',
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
    connected: true,
    label: 'Operation approvals',
    description: 'Commands, file changes and tool calls a provider asks about.',
    policy: 'level',
    answer: 'Allow once',
  },
  {
    id: 'worker-proposal',
    connected: true,
    label: 'Worker proposals',
    description:
      'Workers a coordinator proposes and sessions it asks to adopt.',
    policy: 'level',
    answer: 'Accept',
  },
  {
    id: 'plan-approval',
    connected: true,
    label: 'Plans',
    description: 'Plans of plan-first sessions and workers.',
    policy: 'level',
    answer: 'Approve the plan',
  },
  {
    id: 'session-control',
    connected: true,
    label: 'Session control',
    description:
      'Feedback a coordinator sends to a running child session. Deliveries to an idle coordinator keep their own wake setting.',
    policy: 'level',
    answer: 'Accept',
  },
  {
    id: 'definition-approval',
    connected: true,
    label: 'Definitions and commands',
    description:
      'Worktree setup recipes approved by content. Repository integrations, hooks, watcher commands and repository trust still ask in this version.',
    policy: 'level',
    answer: 'Approve the reviewed content',
  },
  {
    id: 'profile-authority',
    connected: false,
    label: 'Setup profile authority',
    description: 'Profile entries that are withheld for review.',
    policy: 'level',
    answer: 'Approve the entry',
  },
  {
    id: 'configuration-change',
    connected: true,
    label: 'Configuration changes',
    description:
      'Changes proposed by the assistant or a configuration device. Changes of authority still need your confirmation in the desktop.',
    policy: 'level',
    answer: 'Apply the previewed change',
  },
  {
    id: 'full-access',
    connected: true,
    label: 'Full access',
    description:
      'The Full access switch and its confirmation for each session.',
    policy: 'level',
    answer: 'Confirm',
  },
  {
    id: 'result-acceptance',
    connected: true,
    label: 'Result acceptance',
    description: 'Saved results that wait for your review.',
    policy: 'level',
    answer: 'Accept the exact version',
  },
  {
    id: 'worker-merge',
    connected: false,
    label: 'Worker merges',
    description: 'Merging or discarding a worker branch.',
    policy: 'level',
    answer: 'Merge',
  },
  {
    id: 'workflow-gate',
    connected: true,
    label: 'Workflow gates',
    description: 'Human steps in a workflow run.',
    policy: 'level',
    answer: 'Follow the recommendation, otherwise approve',
  },
  {
    id: 'gate-proposal',
    connected: true,
    label: 'Rule proposals',
    description:
      'Gate rules proposed after a run. Lesson proposals still ask in this version.',
    policy: 'level',
    answer: 'Accept the proposal',
  },
  {
    id: 'automation-start',
    connected: true,
    label: 'Automation starts',
    description: 'Automations that ask before each run.',
    policy: 'level',
    answer: 'Start',
  },
  {
    id: 'limit-hold',
    connected: false,
    label: 'Budget and usage limits',
    description:
      'Limits you set. They keep holding at every level unless you override this category.',
    policy: 'hold',
    answer: 'Continue past the limit',
  },
  {
    id: 'external-item',
    connected: true,
    label: 'Rule holds and external items',
    description:
      'Items held by an Inbox rule. They keep waiting at every level unless you override this category. Items posted from outside always wait.',
    policy: 'hold',
    answer: 'Approve',
  },
  {
    id: 'import-checkout-merge',
    connected: false,
    label: 'Import, checkout and merge',
    description: 'Confirmations before importing, checking out or merging.',
    policy: 'level',
    answer: 'Confirm',
  },
] as const satisfies readonly {
  id: string;
  label: string;
  description: string;
  policy: 'level' | 'hold';
  answer: string;
  connected: boolean;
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
  if (level === 'ask') return { ...base, outcome: 'ask' };
  if (
    autonomyCategory(decision.category).policy === 'hold' &&
    !winner?.category
  )
    return { ...base, outcome: 'ask' };
  if (level === 'auto' && decision.risk && decision.risk !== 'normal')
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
  sessions: z.array(autonomySessionOutcomeSchema).max(500).optional(),
});
export type ComputerAutonomyResult = z.infer<
  typeof computerAutonomyResultSchema
>;

export const autonomyClientCredentialSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('operator'),
    key: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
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
