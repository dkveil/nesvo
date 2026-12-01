import {
  defaultComputerAutonomy,
  subsessionOverview,
  workflowChildQueueSchema,
  type WorkflowChildReport,
} from '@nesvo/contracts';
import type { Session } from '@/entities/session';
import { AutonomyIndicator } from '@/features/computer-autonomy/autonomy-indicator';
import {
  AutonomyInboxView,
  type AutonomyInboxRow,
} from '@/features/computer-autonomy/autonomy-inbox';
import { AutonomyOverrideDialog } from '@/features/computer-autonomy/autonomy-override-dialog';
import { SessionWorkflowChip } from '@/features/session-workflow';
import { WorkflowGateDecision } from '@/features/workflow-gate-decision';
import { ChildWorkDrawer } from '@/widgets/delegations/child-work-drawer';
import { ChildQueue } from '@/widgets/workflow-step-result/child-queue';
import { CoordinatorWakeFooter } from '@/widgets/delegations/coordinator-wake';
import { SubsessionBar } from '@/widgets/session-subsessions';
import { WorkflowStatus } from '@/widgets/workflow-status';
import type { Scenario } from '../scenario';
import { buildRecipeRun, recipeStep } from '../fixtures/worktree-recipe';
import { WorktreeRecipeCard } from '@/features/worktree-recipe/worktree-recipe-card';
import { workerDelegation, type Delegation } from '../fixtures/decisions';
import { FIXTURE_COMMIT, fixtureId } from '../fixtures/fixture-id';
import { PROJECT_DIRECTORY, type SessionFactory } from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import { buildStepRecord, buildWorkflowRun } from '../fixtures/workflow-runs';
import { press, query, waitFor } from '../scenario-play';
import { DialogHarness } from '../session-list/dialog-harness';
import {
  chatFactory,
  completedConversation,
  runningConversation,
} from './chat-sessions';
import { conversationScenario } from './conversation-scenario';
import { stepResultScenario } from './step-result-scenarios';

const noop = () => undefined;
const pendingCall = () => new Promise<never>(() => undefined);

type WorkerSpec = {
  title: string;
  status: Delegation['status'];
  session?: Partial<Session>;
  delegation?: Partial<Delegation>;
};

const coordinator = (
  factory: SessionFactory,
  specs: WorkerSpec[],
  running = true,
) => {
  const parent = (running ? runningConversation : completedConversation)(
    factory,
    { role: 'orchestrator', title: 'Coordinate login fixes' },
  );
  const runId = parent.runId ?? '';
  const workers = specs.flatMap(spec =>
    spec.status === 'pending' || spec.status === 'declined'
      ? []
      : [
          (spec.status === 'running'
            ? runningConversation
            : completedConversation)(factory, {
            title: spec.title,
            role: 'worker',
            parentId: parent.id,
            parentRunId: runId,
            status:
              spec.status === 'running'
                ? 'running'
                : spec.status === 'plan-ready' || spec.status === 'planning'
                  ? 'completed'
                  : spec.status === 'failed'
                    ? 'failed'
                    : spec.status === 'stopped'
                      ? 'stopped'
                      : spec.status === 'interrupted'
                        ? 'interrupted'
                        : 'completed',
            ...spec.session,
          }),
        ],
  );
  const delegations = specs.map(spec =>
    workerDelegation(factory, runId, {
      title: spec.title,
      status: spec.status,
      childSessionId:
        workers.find(worker => worker.title === spec.title)?.id ?? null,
      ...spec.delegation,
    }),
  );
  return { session: { ...parent, delegations }, workers };
};

const expandWorker = async (root: HTMLElement) => {
  press(
    await waitFor(() =>
      query(root, '[data-worker-row] button[aria-expanded="false"]'),
    ),
  );
};

export const workerScenarios: Scenario[] = [
  conversationScenario(
    'W01',
    'Worker proposal waiting for approval',
    901,
    factory =>
      coordinator(factory, [
        { title: 'Audit form accessibility', status: 'pending' },
      ]),
  ),
  conversationScenario('W02a', 'Plan-first worker planning', 902, factory =>
    coordinator(factory, [
      {
        title: 'Plan the signup change',
        status: 'planning',
        delegation: { planFirst: true },
      },
    ]),
  ),
  conversationScenario(
    'W02b',
    'Worker plan ready: Accept, Correct, Decline',
    903,
    factory =>
      coordinator(factory, [
        {
          title: 'Plan the signup change',
          status: 'plan-ready',
          delegation: {
            planFirst: true,
            planRound: 1,
            plan: '1. Reuse the Field component.\n2. Validate on blur.\n3. Add two tests.',
          },
        },
      ]),
  ),
  conversationScenario(
    'W03',
    'Worker running with elapsed time',
    904,
    factory =>
      coordinator(factory, [
        { title: 'Audit form accessibility', status: 'running' },
      ]),
  ),
  conversationScenario(
    'W04',
    'Workers completed, failed, stopped, declined, interrupted',
    905,
    factory =>
      coordinator(
        factory,
        [
          { title: 'Audit form accessibility', status: 'completed' },
          {
            title: 'Check focus order',
            status: 'failed',
            delegation: { error: 'Codex exited with code 1.' },
          },
          { title: 'Check labels', status: 'stopped' },
          { title: 'Rewrite the form', status: 'declined' },
          { title: 'Check Safari', status: 'interrupted' },
        ],
        false,
      ),
    { height: 760 },
  ),
  conversationScenario(
    'W05',
    'Worker details: scope, folder and settings',
    906,
    factory =>
      coordinator(factory, [
        { title: 'Audit form accessibility', status: 'running' },
      ]),
    { play: expandWorker },
  ),
  conversationScenario(
    'W06',
    'Worker worktree result: Merge or Discard',
    907,
    factory =>
      coordinator(
        factory,
        [
          {
            title: 'Fix the password field',
            status: 'completed',
            session: {
              mode: 'supervised',
              worktree: {
                projectDirectory: PROJECT_DIRECTORY,
                branch: 'nesvo/password-field',
                base: FIXTURE_COMMIT,
                state: 'active',
                workerTargetBranch: 'feature/login-validation',
              },
            },
            delegation: { mode: 'supervised' },
          },
          {
            title: 'Fix the signup field',
            status: 'completed',
            session: {
              worktree: {
                projectDirectory: PROJECT_DIRECTORY,
                branch: 'nesvo/signup-field',
                base: FIXTURE_COMMIT,
                state: 'removed',
                workerResolution: 'merge',
              },
            },
          },
        ],
        false,
      ),
  ),
  conversationScenario('W07', 'Worker limit refused visibly', 908, factory =>
    coordinator(factory, [
      { title: 'Audit form accessibility', status: 'running' },
      { title: 'Check focus order', status: 'running' },
      {
        title: 'Write the docs',
        status: 'failed',
        delegation: {
          error:
            'A group can have at most two workers beside its parent. Finish a worker first.',
        },
      },
    ]),
  ),
  conversationScenario(
    'W08',
    'Child sessions under the turn with a decision flag',
    909,
    factory => {
      const base = coordinator(
        factory,
        [
          { title: 'Audit form accessibility', status: 'running' },
          {
            title: 'Check focus order',
            status: 'completed',
            session: {
              pendingApprovals: [],
              plan: null,
            },
          },
        ],
        false,
      );
      const runId = base.session.runId ?? '';
      return {
        ...base,
        session: {
          ...base.session,
          turnChildren: [
            {
              runId,
              sessionIds: base.workers.map(worker => worker.id),
            },
          ],
        },
      };
    },
  ),
  conversationScenario(
    'W09',
    'Agents bar with working children',
    910,
    factory => {
      const base = coordinator(factory, [
        { title: 'Audit form accessibility', status: 'running' },
        { title: 'Check focus order', status: 'running' },
      ]);
      const overview = subsessionOverview(base.session, [
        base.session,
        ...base.workers,
      ]);
      return {
        ...base,
        activityBar: (
          <SubsessionBar
            overview={overview}
            parentDirectory={base.session.directory}
            connected
            onStopChild={noop}
            onOpen={noop}
          />
        ),
      };
    },
  ),
  conversationScenario(
    'W10',
    'Group run: Stop group and Waiting on child sessions',
    911,
    factory => {
      const base = coordinator(factory, [
        { title: 'Audit form accessibility', status: 'running' },
        { title: 'Check focus order', status: 'running' },
      ]);
      const runId = base.session.runId ?? '';
      return {
        ...base,
        session: {
          ...base.session,
          coordinatorWait: {
            runId,
            cursor: 0,
            startedAt: factory.clock.minutesAgo(2),
            away: false,
            workers: base.workers.map(worker => ({
              sessionId: worker.id,
              runId: worker.runId,
            })),
          },
        },
      };
    },
  ),
  {
    id: 'W12a',
    name: 'Child work drawer loading',
    width: 'panel',
    render: context => {
      const factory = chatFactory(context, 912);
      const base = coordinator(factory, [
        { title: 'Audit form accessibility', status: 'running' },
      ]);
      const child = base.workers[0] ?? base.session;
      return (
        <ChildWorkDrawer
          coordinator={base.session}
          child={child}
          runId={child.runId}
          connected
          api={stubApi()}
          onClose={noop}
          onOpen={noop}
          onDiff={noop}
        />
      );
    },
  },
  {
    id: 'W12b',
    name: 'Child work drawer error',
    width: 'panel',
    render: context => {
      const factory = chatFactory(context, 913);
      const base = coordinator(factory, [
        { title: 'Audit form accessibility', status: 'running' },
      ]);
      const child = base.workers[0] ?? base.session;
      return (
        <ChildWorkDrawer
          coordinator={base.session}
          child={child}
          runId={child.runId}
          connected
          api={stubApi({}, 'reject')}
          onClose={noop}
          onOpen={noop}
          onDiff={noop}
        />
      );
    },
  },
  conversationScenario(
    'W13a',
    'Coordinator wake footer: resume when children finish',
    914,
    factory => {
      const base = coordinator(
        factory,
        [{ title: 'Audit form accessibility', status: 'completed' }],
        false,
      );
      return {
        ...base,
        coordinationFooter: (
          <CoordinatorWakeFooter
            session={base.session}
            children={base.workers}
            control={{
              state: {
                sessionId: base.session.id,
                enabled: true,
                effective: true,
                revision: 3,
                directChildren: 1,
                pending: 1,
                batchId: factory.id(),
                reason: 'hold',
                continueRequired: true,
              },
              save: async () => undefined,
              resume: async () => undefined,
              pending: false,
              error: '',
            }}
          />
        ),
      };
    },
  ),
  conversationScenario(
    'WF1',
    'Workflow chip: none, assigned, missing, unsupported',
    921,
    factory => {
      const session = completedConversation(factory, {
        workflow: { name: 'standard', root: 'project' },
      });
      return {
        session,
        workflowChip: (
          <>
            <SessionWorkflowChip
              hostId="local"
              directory={session.directory}
              provider={session.provider}
              assigned={session.workflow}
              disabled={false}
              onAssign={noop}
              onOpenEditor={noop}
              listDefinitions={pendingCall}
            />
            <SessionWorkflowChip
              hostId="local"
              directory={session.directory}
              provider={session.provider}
              assigned={null}
              disabled={false}
              unsupported
              onAssign={noop}
              onOpenEditor={noop}
              listDefinitions={pendingCall}
            />
          </>
        ),
      };
    },
  ),
  {
    id: 'WF2',
    name: 'Workflow status chip for each run status',
    width: 'chat',
    height: 260,
    render: context => {
      const factory = chatFactory(context, 922);
      return (
        <div className="flex flex-wrap gap-2 p-4">
          {(
            [
              'pending',
              'planning',
              'implementing',
              'checking',
              'fixing',
              'awaiting-human',
              'needs-attention',
              'passed',
              'failed',
              'rejected',
              'stopped',
              'interrupted',
            ] as const
          ).map(status => (
            <WorkflowStatus
              key={status}
              run={buildWorkflowRun({
                clock: context.clock,
                id: factory.id(),
                sessionId: factory.id(),
                status,
              })}
              open={false}
              onToggle={noop}
            />
          ))}
        </div>
      );
    },
  },
  conversationScenario(
    'WF3',
    'Workflow step session: mode locked, queue off',
    923,
    factory => ({
      session: runningConversation(factory, {
        workflowRunId: factory.id(),
        workflowStepId: factory.id(),
        title: 'typecheck step',
      }),
      canQueue: false,
    }),
  ),
  {
    id: 'WF4',
    name: 'Workflow gate decision: Accept, Fix or Reject',
    width: 'chat',
    height: 360,
    render: context => {
      const factory = chatFactory(context, 924);
      const run = buildWorkflowRun({
        clock: context.clock,
        id: factory.id(),
        sessionId: factory.id(),
        status: 'awaiting-human',
      });
      return (
        <div className="p-4">
          <WorkflowGateDecision
            run={run}
            step={buildStepRecord({
              clock: context.clock,
              id: factory.id(),
              run,
              state: 'awaiting-human',
            })}
            enabled
          />
        </div>
      );
    },
  },
  stepResultScenario,
  {
    id: 'WF6',
    name: 'Child queue rows for a workflow step',
    width: 'panel',
    render: () => {
      const report = (
        status: WorkflowChildReport['status'],
        summary: string,
      ): WorkflowChildReport => ({
        status,
        summary,
        links: [],
        notes: [],
        outputs: {},
      });
      const items = workflowChildQueueSchema.parse([
        {
          index: 0,
          title: 'Update the README',
          sessionId: fixtureId(7702, 1),
          state: 'finished',
          reason: null,
          report: report('passed', 'Updated the setup section and links.'),
        },
        {
          index: 1,
          title: 'Fix the flaky login test',
          sessionId: fixtureId(7702, 2),
          state: 'finished',
          reason: null,
          report: report(
            'needs-attention',
            'The test passes locally but the CI cache still holds the old fixture.',
          ),
        },
        {
          index: 2,
          title: 'Bump the API client',
          sessionId: fixtureId(7702, 3),
          state: 'running',
          reason: null,
          report: null,
        },
        {
          index: 3,
          title: 'Translate the onboarding copy',
          sessionId: null,
          state: 'waiting',
          reason: 'Waiting for a free slot: 2 of 2 children are running.',
          report: null,
        },
      ]);
      return (
        <div className="p-4">
          <ChildQueue items={items} hostId="local" onSession={noop} />
        </div>
      );
    },
  },
  {
    id: 'WF7',
    name: 'Worktree recipe card: run states and output',
    width: 'chat',
    height: 760,
    render: ({ clock }) => (
      <div className="flex flex-col gap-3 p-4">
        {[
          buildRecipeRun(clock, { status: 'needs-approval', steps: [] }),
          buildRecipeRun(clock, {
            status: 'running',
            steps: [
              recipeStep(clock, 'copy', 'completed'),
              recipeStep(clock, 'setup', 'running', 'Resolving packages…'),
            ],
          }),
          buildRecipeRun(clock),
          buildRecipeRun(clock, {
            status: 'failed',
            error: 'Setup exited with code 1.',
            steps: [
              recipeStep(clock, 'copy', 'completed'),
              recipeStep(
                clock,
                'setup',
                'failed',
                'error: lockfile had changes, but lockfile is frozen',
              ),
            ],
          }),
        ].map(run => (
          <WorktreeRecipeCard
            key={run.status}
            run={run}
            enabled
            pending={false}
            error=""
            decide={noop}
          />
        ))}
      </div>
    ),
  },
  {
    id: 'AU1',
    name: 'Autonomy indicator: Auto, Full and last known',
    width: 'rail',
    height: 200,
    render: () => (
      <div className="flex flex-col gap-2 p-3">
        <AutonomyIndicator
          view={{
            autonomy: { ...defaultComputerAutonomy, level: 'auto' },
            live: true,
          }}
          computerName="Studio Mac"
          onOpen={noop}
        />
        <AutonomyIndicator
          view={{
            autonomy: { ...defaultComputerAutonomy, level: 'full', waiting: 2 },
            live: true,
          }}
          computerName="Studio Mac"
          onOpen={noop}
        />
        <AutonomyIndicator
          view={{
            autonomy: { ...defaultComputerAutonomy, level: 'full' },
            live: false,
          }}
          computerName="Studio Mac"
          onOpen={noop}
        />
      </div>
    ),
  },
  {
    id: 'AU2',
    name: 'Automatic decisions in history and Inbox',
    width: 'chat',
    render: context => {
      const sessionId = fixtureId(7701, 1);
      const resolution = (
        index: number,
        values: Partial<AutonomyInboxRow>,
      ): AutonomyInboxRow => ({
        id: fixtureId(7701, 10 + index),
        key: `fixture-${index}`,
        category: 'operation-approval',
        level: 'auto',
        scope: { kind: 'computer' },
        answer: 'Allow once',
        summary: 'Allowed bun run check in the project folder',
        sessionId,
        status: 'resolved',
        detail: null,
        more: null,
        undo: null,
        createdAt: context.clock.minutesAgo(5 + index * 7),
        hostId: 'local',
        ...values,
      });
      const props = {
        computers: [{ id: 'local', name: 'Studio Mac' }],
        sessions: [
          { id: sessionId, hostId: 'local', title: 'Fix the login redirect' },
        ],
        onHistory: noop,
        onSession: noop,
      };
      return (
        <div className="space-y-6">
          <AutonomyInboxView
            {...props}
            history={false}
            today={3}
            undelivered={1}
            rows={[]}
          />
          <AutonomyInboxView
            {...props}
            history
            today={3}
            undelivered={1}
            rows={[
              resolution(0, {}),
              resolution(1, {
                level: 'full',
                summary: 'Approved worker Review the API contract',
                category: 'worker-proposal',
                more: 'Worker scope: packages/contracts',
                undo: '2 minutes',
              }),
              resolution(2, {
                status: 'failed',
                summary: 'Answered the build question',
                detail: 'The session ended before the answer arrived.',
              }),
              resolution(3, {
                sessionId: null,
                summary: 'Allowed reading the shared skills folder',
              }),
            ]}
          />
        </div>
      );
    },
  },
  {
    id: 'AU3',
    name: 'Autonomy override dialog',
    overlay: true,
    render: () => (
      <DialogHarness
        render={close => (
          <AutonomyOverrideDialog
            open
            editing={null}
            local={false}
            sessions={[{ id: 'session-1', label: 'Fix login form validation' }]}
            automations={[{ id: 'job-1', label: 'Nightly triage' }]}
            onOpenChange={open => {
              if (!open) close();
            }}
            onSave={noop}
            chooseDirectory={async () => null}
          />
        )}
      />
    ),
  },
];
