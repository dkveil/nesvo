import {
  desktopScheduledJobSchema,
  lessonOverviewSchema,
  resolvedDecisionPrecedentSchema,
  resolvedGateRuleSchema,
  type DesktopScheduledJob,
  type LessonOverview,
  type ResolvedDecisionPrecedent,
  type ResolvedGateRule,
} from '@nesvo/contracts';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { FIXTURE_HASH, fixtureId } from '../fixtures/fixture-id';
import { buildScheduledJob } from '../fixtures/workflow-runs';
import { PROJECT_ROOT } from './workflow-catalog';

type RuleInput = {
  id: string;
  step: string;
  rule: string;
  why: string;
  check: string;
  status?: 'active' | 'retired';
  kind?: 'instruction' | 'check';
  undo?: boolean;
  workflow?: string;
};

const ruleSource = (folder: string, id: string) => ({
  scope: 'project' as const,
  path: `${PROJECT_ROOT}/${folder}/${id}.md`,
  contentHash: FIXTURE_HASH,
});

export const gateRule = ({
  id,
  step,
  rule,
  why,
  check,
  status = 'active',
  kind = 'instruction',
  undo = false,
  workflow = 'standard',
}: RuleInput): ResolvedGateRule =>
  resolvedGateRuleSchema.parse({
    id,
    type: 'gate-rule',
    description: `Applies when ${step} reviews a change`,
    kind,
    scope: { workflows: [workflow], steps: [step] },
    status,
    provenance: {
      source: 'run',
      run: 'run-2026-11-28',
      step,
      date: '2026-11-28',
      session: fixtureId(8601, 1),
    },
    body: { rule, why, check },
    source: ruleSource('gate-rules', id),
    metrics: {
      delivered: 14,
      cited: 5,
      lastDelivered: '2026-11-30T09:00:00.000Z',
      lastCited: '2026-11-29T16:00:00.000Z',
    },
    ...(undo
      ? {
          undo: {
            conversationId: fixtureId(8602, 1),
            changeId: fixtureId(8602, 2),
          },
        }
      : {}),
  });

export const reviewRules = [
  gateRule({
    id: 'rule-0007',
    step: 'code-review',
    rule: 'Flag every new public export without a test.',
    why: 'Untested exports caused two regressions last month.',
    check: 'The review lists untested exports.',
    undo: true,
  }),
  gateRule({
    id: 'rule-0008',
    step: 'code-review',
    kind: 'check',
    rule: 'Run the accessibility lint on changed components.',
    why: 'Missing labels slipped through reviews.',
    check: 'bun run lint:a11y passes.',
  }),
];

export const retiredRule = gateRule({
  id: 'rule-0003',
  step: 'code-review',
  status: 'retired',
  rule: 'Ask for screenshots of every UI change.',
  why: 'Replaced by the visual review step.',
  check: 'A screenshot is attached.',
});

export const ownerPrecedent: ResolvedDecisionPrecedent =
  resolvedDecisionPrecedentSchema.parse({
    id: 'decision-0004',
    type: 'decision',
    description: 'Applies when owner-approval reviews a dependency bump',
    kind: 'instruction',
    scope: { workflows: ['standard'], steps: ['owner-approval'] },
    status: 'active',
    provenance: {
      source: 'run',
      run: 'run-2026-11-20',
      step: 'owner-approval',
      date: '2026-11-20',
      session: fixtureId(8601, 2),
    },
    body: {
      rule: 'Approve patch-level dependency bumps when the tests pass.',
      why: 'Patch bumps were approved without changes twelve times.',
      check: 'The diff only touches the lockfile and package.json.',
    },
    source: ruleSource('decisions', 'decision-0004'),
    undo: { conversationId: fixtureId(8603, 1), changeId: fixtureId(8603, 2) },
  });

export const emptyLessons = (clock: FixtureClock): LessonOverview =>
  lessonOverviewSchema.parse({
    settings: {
      dailyProposals: false,
      provider: 'Claude Code',
      model: 'haiku',
      costNormUsd: 5,
    },
    proposal: {
      status: 'idle',
      proposalId: null,
      sessionId: null,
      startedAt: null,
      finishedAt: clock.daysAgo(1),
      proposed: 0,
      dropped: 0,
      error: null,
    },
    nextProposalAt: null,
    lessons: [],
    issues: [],
    incidents: [],
    pendingIncidents: 0,
  });

export const workflowJob = (
  clock: FixtureClock,
  index: number,
  name: string,
  overrides: Partial<DesktopScheduledJob> = {},
): DesktopScheduledJob =>
  desktopScheduledJobSchema.parse({
    ...buildScheduledJob({ clock, id: fixtureId(8604, index), name }),
    prompt: '',
    workflow: {
      name: 'standard',
      specPath: `${PROJECT_ROOT}/tasks/login-form.md`,
    },
    ...overrides,
  });
