import {
  definitionCatalogSchema,
  desktopScheduledJobSchema,
  desktopWorkflowRunSchema,
  desktopWorkflowStepRecordSchema,
  type DefinitionCatalog,
  type DesktopScheduledJob,
  type DesktopWorkflowRun,
  type DesktopWorkflowStepRecord,
  type WorkflowRunStatus,
} from '@nesvo/contracts';
import { FIXTURE_HASH, fixtureId } from './fixture-id';
import type { FixtureClock } from './fixture-clock';
import { PROJECT_DIRECTORY } from './sessions';

type WorkflowRunInput = {
  clock: FixtureClock;
  id: string;
  sessionId: string;
  status: WorkflowRunStatus;
  hostId?: string;
  attention?: string | null;
};

const workflowSource = (name: string) => ({
  scope: 'project' as const,
  path: `${PROJECT_DIRECTORY}/.agents/workflows/${name}.md`,
  contentHash: FIXTURE_HASH,
});

export const buildWorkflowRun = ({
  clock,
  id,
  sessionId,
  status,
  hostId = 'local',
  attention = null,
}: WorkflowRunInput): DesktopWorkflowRun =>
  desktopWorkflowRunSchema.parse({
    id,
    revision: 1,
    workflow: {
      name: 'standard',
      description: 'Plan review, checks and owner approval.',
      body: '',
      source: workflowSource('workflows/standard'),
      notes: [],
      steps: [
        {
          name: 'typecheck',
          type: 'command',
          phase: 'pre-done',
          skill: null,
          timeout: '15m',
          retries: 1,
          on_fail: 'fix',
          effect: 'local',
          needs: [],
          body: 'bun run typecheck',
          source: workflowSource('steps/typecheck'),
          notes: [],
        },
      ],
    },
    specPath: `${PROJECT_DIRECTORY}/.agents/tasks/login-form.md`,
    specHash: FIXTURE_HASH,
    specTitle: 'Login form validation',
    sessionId,
    directory: PROJECT_DIRECTORY,
    projectRoot: PROJECT_DIRECTORY,
    isolation: null,
    gateProvider: 'Claude Code',
    gateModel: 'sonnet',
    status,
    phase: 'pre-done',
    currentStepIndex: 0,
    attention,
    createdAt: clock.hoursAgo(2),
    updatedAt: clock.minutesAgo(3),
    finishedAt: null,
    hostId,
  });

type ScheduledJobInput = {
  clock: FixtureClock;
  id: string;
  name: string;
  hostId?: string;
};

export const buildScheduledJob = ({
  clock,
  id,
  name,
  hostId = 'local',
}: ScheduledJobInput): DesktopScheduledJob =>
  desktopScheduledJobSchema.parse({
    id,
    revision: 1,
    name,
    prompt: 'Triage new issues and label them.',
    directory: PROJECT_DIRECTORY,
    provider: 'codex',
    model: 'gpt-5.5',
    effort: null,
    schedule: { kind: 'daily', time: '09:00' },
    timeZone: 'Europe/Warsaw',
    active: true,
    nextRunAt: clock.minutesAhead(600),
    createdAt: clock.daysAgo(10),
    updatedAt: clock.daysAgo(1),
    hostId,
  });

type StepRecordInput = {
  clock: FixtureClock;
  id: string;
  run: DesktopWorkflowRun;
  state: DesktopWorkflowStepRecord['state'];
  name?: string;
  type?: DesktopWorkflowStepRecord['type'];
};

export const buildStepRecord = ({
  clock,
  id,
  run,
  state,
  name = 'owner-approval',
  type = 'human',
}: StepRecordInput): DesktopWorkflowStepRecord =>
  desktopWorkflowStepRecordSchema.parse({
    id,
    runId: run.id,
    revision: 1,
    index: 0,
    name,
    type,
    phase: 'pre-push',
    state,
    attempt: 1,
    result: null,
    sessionId: null,
    reviewId: null,
    reviewVersion: null,
    skip: null,
    updatedAt: clock.minutesAgo(2),
    startedAt: clock.minutesAgo(4),
    hostId: run.hostId,
  });

export const buildDefinitionCatalog = (
  clock: FixtureClock,
): DefinitionCatalog => {
  const standard = buildWorkflowRun({
    clock,
    id: fixtureId(7401, 1),
    sessionId: fixtureId(7401, 2),
    status: 'checking',
  }).workflow;
  const globalSource = (name: string) => ({
    scope: 'global' as const,
    path: `C:/Users/dev/.nesvo/workflows/${name}.md`,
    contentHash: FIXTURE_HASH,
  });
  return definitionCatalogSchema.parse({
    roots: {
      global: 'C:/Users/dev/.nesvo',
      project: `${PROJECT_DIRECTORY}/.agents`,
    },
    steps: standard.steps,
    workflows: [
      standard,
      {
        ...standard,
        name: 'quick-fix',
        description: 'Typecheck only.',
        source: workflowSource('workflows/quick-fix'),
      },
      {
        ...standard,
        name: 'release',
        description: 'Checks, changelog and owner sign-off.',
        source: globalSource('release'),
      },
    ],
    issues: [],
  });
};
