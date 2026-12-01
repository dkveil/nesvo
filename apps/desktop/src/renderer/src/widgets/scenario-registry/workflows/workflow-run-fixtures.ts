import {
  desktopWorkflowRunSchema,
  desktopWorkflowStepRecordSchema,
  type DesktopWorkflowRun,
  type DesktopWorkflowStepRecord,
  type ResolvedWorkflow,
  type StepPhase,
  type WorkflowRunStatus,
} from '@nesvo/contracts';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { FIXTURE_HASH } from '../fixtures/fixture-id';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { standardWorkflow } from './workflow-catalog';

type RunInput = {
  clock: FixtureClock;
  id: string;
  sessionId: string;
  status: WorkflowRunStatus;
  workflow?: ResolvedWorkflow;
  phase?: StepPhase | null;
  currentStepIndex?: number | null;
  hostId?: string;
  projectRoot?: string;
  overrides?: Partial<DesktopWorkflowRun>;
};

export const buildRun = ({
  clock,
  id,
  sessionId,
  status,
  workflow = standardWorkflow,
  phase = 'pre-done',
  currentStepIndex = null,
  hostId = 'local',
  projectRoot = PROJECT_DIRECTORY,
  overrides = {},
}: RunInput): DesktopWorkflowRun =>
  desktopWorkflowRunSchema.parse({
    id,
    revision: 1,
    workflow,
    specPath: `${projectRoot}/.agents/tasks/login-form.md`,
    specHash: FIXTURE_HASH,
    specTitle: 'Login form validation',
    sessionId,
    directory: projectRoot,
    projectRoot,
    isolation: null,
    gateProvider: 'Claude Code',
    gateModel: 'sonnet',
    status,
    phase,
    currentStepIndex,
    attention: null,
    createdAt: clock.minutesAgo(40),
    updatedAt: clock.minutesAgo(2),
    finishedAt: null,
    hostId,
    ...overrides,
  });

type RecordInput = {
  clock: FixtureClock;
  id: string;
  run: DesktopWorkflowRun;
  index: number;
  state: DesktopWorkflowStepRecord['state'];
  attempt?: number;
  sessionId?: string | null;
  startedMinutesAgo?: number;
  overrides?: Partial<DesktopWorkflowStepRecord>;
};

export const buildRecord = ({
  clock,
  id,
  run,
  index,
  state,
  attempt = 1,
  sessionId = null,
  startedMinutesAgo = 6,
  overrides = {},
}: RecordInput): DesktopWorkflowStepRecord => {
  const step = run.workflow.steps[index]!;
  return desktopWorkflowStepRecordSchema.parse({
    id,
    runId: run.id,
    revision: 1,
    index,
    name: step.name,
    type: step.type,
    phase: step.phase,
    state,
    attempt,
    result: null,
    sessionId,
    reviewId: null,
    reviewVersion: null,
    skip: null,
    updatedAt: clock.minutesAgo(Math.max(startedMinutesAgo - 2, 0)),
    startedAt: clock.minutesAgo(startedMinutesAgo),
    hostId: run.hostId,
    ...overrides,
  });
};
