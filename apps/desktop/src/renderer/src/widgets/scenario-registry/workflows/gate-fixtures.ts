import {
  autonomyStatisticsSchema,
  gateRuleOverviewSchema,
  gateTrustViewSchema,
  type AutonomyStatistics,
  type GateRuleOverview,
  type GateTrustView,
} from '@nesvo/contracts';
import type { WorkflowGateHost } from '@/features/workflow-gate-decision/workflow-gate-host';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { fixtureId } from '../fixtures/fixture-id';
import { scenarioGateHost } from '../fixtures/scenario-hosts';

const EVIDENCE_HASH = 'd'.repeat(64);
const DEFINITION_HASH = 'e'.repeat(64);

const trustCondition = {
  when: 'lane == "light"' as const,
  maximumFiles: 5,
  maximumLines: 120,
  passedChecks: ['typecheck', 'unit-tests'],
  protectedPaths: ['src/billing', 'migrations'],
};

type TrustInput = {
  clock: FixtureClock;
  cases?: boolean;
  split?: boolean;
  current?: boolean;
  proposal?: boolean;
  memoryEnabled?: boolean;
};

const trustCase = (
  clock: FixtureClock,
  index: number,
  safe: boolean,
  overrides: Partial<GateTrustView['cases'][number]> = {},
) => ({
  runId: fixtureId(8701, index),
  sessionId: fixtureId(8702, index),
  stepId: fixtureId(8703, index),
  at: clock.daysAgo(index),
  safe,
  decision: 'accept' as const,
  stage: 'pre-push' as const,
  lane: 'light' as const,
  risk: 'low' as const,
  paths: ['src/login/login-form.tsx'],
  files: 2,
  lines: 38,
  checks: ['typecheck', 'unit-tests'],
  concerns: [],
  ...overrides,
});

export const trustView = ({
  clock,
  cases = false,
  split = false,
  current = true,
  proposal = false,
  memoryEnabled = true,
}: TrustInput): GateTrustView =>
  gateTrustViewSchema.parse({
    definition: DEFINITION_HASH,
    record: {
      revision: 3,
      reasons: 'Billing and migrations need a person.',
      humanRequired: false,
      split: split
        ? {
            definition: DEFINITION_HASH,
            evidence: EVIDENCE_HASH,
            condition: trustCondition,
          }
        : null,
      dismissed: null,
    },
    cases: cases
      ? [
          trustCase(clock, 1, true),
          trustCase(clock, 2, true, { files: 1, lines: 6 }),
          trustCase(clock, 3, false, {
            decision: 'fix',
            lane: 'full',
            risk: 'elevated',
            paths: ['src/billing/invoice.ts', 'migrations/0042_invoices.sql'],
            files: 9,
            lines: 412,
            concerns: ['diff', 'override'],
          }),
          trustCase(clock, 4, false, {
            decision: 'reject',
            lane: null,
            risk: 'unknown',
            files: null,
            lines: null,
            checks: [],
          }),
        ]
      : [],
    current,
    memoryEnabled,
    ...(proposal
      ? {
          proposal: {
            evidence: EVIDENCE_HASH,
            findings: [
              'Every light-lane change under 120 lines was approved without edits.',
              'Changes under src/billing were sent back twice.',
            ],
            candidate: trustCondition,
            condition: trustCondition,
            trusted: 14,
            human: 3,
          },
        }
      : {}),
  });

type AutonomyInput = {
  level?: 0 | 1 | 2 | 3 | 4;
  observations?: number;
  agreements?: number;
};

export const autonomyView = ({
  level = 2,
  observations = 0,
  agreements = 0,
}: AutonomyInput = {}): AutonomyStatistics =>
  autonomyStatisticsSchema.parse({
    settings: { revision: 1, level, minimum: 10, windowDays: 30 },
    observations,
    agreements,
    overrides: 0,
    proposal: null,
    considerNarrowing: false,
  });

export const overview = (
  fields: Partial<GateRuleOverview> = {},
): GateRuleOverview =>
  gateRuleOverviewSchema.parse({
    enabled: true,
    proposals: [],
    generation: null,
    ...fields,
  });

type GateHostInput = {
  trust?: GateTrustView;
  autonomy?: AutonomyStatistics;
  failure?: string;
  overrides?: Partial<WorkflowGateHost>;
};

const pending = () => new Promise<never>(() => undefined);

export const gateHost = ({
  trust,
  autonomy,
  failure,
  overrides = {},
}: GateHostInput): WorkflowGateHost =>
  scenarioGateHost({
    gateRules: async input => {
      if (failure) throw new Error(failure);
      if (input.action === 'autonomy-read')
        return autonomy ? overview({ autonomy }) : pending();
      if (input.action === 'trust-read')
        return trust ? overview({ trust }) : pending();
      return pending();
    },
    ...overrides,
  });
