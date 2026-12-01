import {
  desktopWorkflowStepRecordSchema,
  type CheckEvidence,
  type DesktopWorkflowRun,
  type DesktopWorkflowStepRecord,
} from '@nesvo/contracts';
import type { FixtureClock } from './fixture-clock';
import { FIXTURE_COMMIT, FIXTURE_HASH, fixtureId } from './fixture-id';
import { PROJECT_DIRECTORY } from './sessions';

const typecheckResult = (
  clock: FixtureClock,
  attempt: number,
  passed: boolean,
  check?: CheckEvidence,
) => ({
  name: 'typecheck',
  type: 'command' as const,
  phase: 'pre-done' as const,
  status: passed ? ('pass' as const) : ('fail' as const),
  summary: passed
    ? 'TypeScript reported no errors.'
    : 'TypeScript reported 3 errors in src/login/form.tsx.',
  evidence: [
    {
      kind: 'log' as const,
      label: 'tsc output',
      path: `${PROJECT_DIRECTORY}/.nesvo/evidence/typecheck-${attempt}.log`,
      text: null,
      url: null,
    },
    {
      kind: 'text' as const,
      label: 'First error',
      path: null,
      text: "src/login/form.tsx(42,7): error TS2322: Type 'string' is not assignable to type 'number'.",
      url: null,
    },
    {
      kind: 'link' as const,
      label: 'CI run',
      path: null,
      text: null,
      url: 'https://github.com/atlas/web/actions/runs/1234',
    },
  ],
  outputs: passed
    ? { errors: '0', duration: '41s' }
    : { errors: '3', firstFile: 'src/login/form.tsx' },
  notes: passed ? ['Fixed in attempt 2 by the implementing session.'] : [],
  attempts: [
    {
      attempt: 1,
      status: 'refused' as const,
      summary: 'Three type errors in the login form.',
      findings: [],
    },
    ...(passed
      ? [
          {
            attempt: 2,
            status: 'accepted' as const,
            summary: 'No type errors.',
            findings: [],
          },
        ]
      : []),
  ],
  ...(check ? { check } : {}),
  startedAt: clock.minutesAgo(12 - attempt * 4),
  finishedAt: clock.minutesAgo(11 - attempt * 4),
  durationMs: 41_000,
  cost: { usd: null, inputTokens: null, outputTokens: null, provider: null },
  attempt,
});

const stepRecord = (
  clock: FixtureClock,
  run: DesktopWorkflowRun,
  attempt: number,
  passed: boolean,
  check?: CheckEvidence,
): DesktopWorkflowStepRecord =>
  desktopWorkflowStepRecordSchema.parse({
    id: fixtureId(7501, attempt),
    runId: run.id,
    revision: 1,
    index: 0,
    name: 'typecheck',
    type: 'command',
    phase: 'pre-done',
    state: passed ? 'passed' : 'failed',
    attempt,
    result: typecheckResult(clock, attempt, passed, check),
    sessionId: null,
    reviewId: null,
    reviewVersion: null,
    skip: null,
    updatedAt: clock.minutesAgo(10 - attempt * 4),
    startedAt: clock.minutesAgo(12 - attempt * 4),
    hostId: run.hostId,
  });

export const typecheckAttempts = (
  clock: FixtureClock,
  run: DesktopWorkflowRun,
) => [stepRecord(clock, run, 1, false), stepRecord(clock, run, 2, true)];

const candidate = {
  id: FIXTURE_HASH,
  intent: 'tests' as const,
  coverage: 'Unit tests',
  target: { runner: 'package-script' as const, script: 'test' },
  directory: '.',
  source: {
    file: 'package.json',
    location: 'scripts.test',
    hash: FIXTURE_HASH,
  },
  availability: 'available' as const,
  reason: null,
};

export const mappedCheckRecord = (
  clock: FixtureClock,
  run: DesktopWorkflowRun,
) =>
  stepRecord(clock, run, 1, true, {
    profileHash: FIXTURE_HASH,
    proposed: candidate,
    rationale: 'package.json defines test; the assistant mapped it as Tests.',
    mapping: {
      conversationId: fixtureId(7502, 1),
      changeId: fixtureId(7502, 2),
    },
    invocations: [
      {
        candidate,
        command: 'bun run test',
        head: FIXTURE_COMMIT,
        mode: 'read-only',
        substitution: null,
        outcome: 'passed',
        exitCode: 0,
        proof: 'Node test runner reported 48 tests.',
        reason: 'The test suite passed.',
        startedAt: clock.minutesAgo(6),
        finishedAt: clock.minutesAgo(5),
      },
    ],
  });
