import type { DesktopSession, ResolvedWorkflow } from '@nesvo/contracts';
import { entityKey } from '@/shared/lib/host-key';
import type { Scenario, ScenarioContext } from '../scenario';
import {
  localComputer,
  REMOTE_HOST_ID,
  SECOND_REMOTE_HOST_ID,
  secondSshComputer,
  sshComputer,
} from '../fixtures/computers';
import { commandApproval, queuedMessage } from '../fixtures/decisions';
import {
  createSessionFactory,
  REMOTE_PROJECT_DIRECTORY,
  SECOND_PROJECT_DIRECTORY,
  type SessionFactory,
} from '../fixtures/sessions';
import { fixtureId } from '../fixtures/fixture-id';
import { wakeState } from './flow-fixtures';
import { FlowsHarness, type FlowsInput } from './flows-harness';
import { buildStep, buildWorkflow, standardWorkflow } from './workflow-catalog';
import { buildRecord, buildRun } from './workflow-run-fixtures';

const FLOWS_HEIGHT = 720;

type Built = FlowsInput;

const flows = (
  id: string,
  name: string,
  build: (context: ScenarioContext) => Built,
): Scenario => ({
  id,
  name,
  width: 'wide',
  height: FLOWS_HEIGHT,
  render: context => <FlowsHarness {...build(context)} />,
});

const running = (
  factory: SessionFactory,
  title: string,
  overrides: Partial<DesktopSession> = {},
) =>
  factory.session({
    title,
    status: 'running',
    runId: factory.runId(),
    activity: 'Running bun run test',
    ...overrides,
  });

const idle = (
  factory: SessionFactory,
  title: string,
  overrides: Partial<DesktopSession> = {},
) => factory.session({ title, status: 'completed', ...overrides });

const withHash = (workflow: ResolvedWorkflow, hash: string) => ({
  ...workflow,
  source: { ...workflow.source, contentHash: hash.repeat(64) },
});

type CheckingFlow = {
  factory: SessionFactory;
  namespace: number;
  author: DesktopSession;
  reviewer?: DesktopSession;
  workflow?: ResolvedWorkflow;
  hostId?: string;
  projectRoot?: string;
};

const checkingFlow = ({
  factory,
  namespace,
  author,
  reviewer,
  workflow = standardWorkflow,
  hostId = 'local',
  projectRoot,
}: CheckingFlow) => {
  const run = buildRun({
    clock: factory.clock,
    id: fixtureId(namespace, 1),
    sessionId: author.id,
    status: 'checking',
    workflow,
    hostId,
    ...(projectRoot ? { projectRoot } : {}),
  });
  const record = (
    index: number,
    state: 'passed' | 'running',
    sessionId: string | null = null,
  ) =>
    buildRecord({
      clock: factory.clock,
      id: fixtureId(namespace, 10 + index),
      run,
      index,
      state,
      sessionId,
    });
  return {
    run,
    steps: [
      record(1, 'passed'),
      record(2, 'running'),
      ...(reviewer ? [record(3, 'running', reviewer.id)] : []),
    ],
  };
};

const standardFlow = (context: ScenarioContext, namespace: number) => {
  const factory = createSessionFactory(context.clock, namespace);
  const author = running(factory, 'Login form validation');
  const reviewer = running(factory, 'Review the login diff', {
    provider: 'Claude Code',
    model: 'sonnet',
    activity: 'Reading the diff',
  });
  const { run, steps } = checkingFlow({
    factory,
    namespace,
    author,
    reviewer,
  });
  return { factory, author, reviewer, run, steps };
};

const coordinatorTree = (
  factory: SessionFactory,
  title: string,
  children: { title: string; overrides?: Partial<DesktopSession> }[],
  overrides: Partial<DesktopSession> = {},
) => {
  const root = running(factory, title, {
    role: 'orchestrator',
    provider: 'Claude Code',
    model: 'opus',
    ...overrides,
  });
  const workers = children.map(child =>
    running(factory, child.title, {
      role: 'worker',
      parentId: root.id,
      parentRunId: root.runId,
      hostId: root.hostId,
      ...child.overrides,
    }),
  );
  return [root, ...workers];
};

const sequence = (
  names: string[],
  phase: 'pre-done' | 'pre-push' = 'pre-done',
) =>
  names.map(name =>
    buildStep(name, 'command', phase, { body: `bun run ${name}` }),
  );

const chained = (
  name: string,
  steps: ReturnType<typeof buildStep>[],
  edges: { from: string; to: string; when: 'success' | 'failure' | 'any' }[],
) =>
  buildWorkflow(name, steps, {
    graph: { explicit: true, edges },
  });

const statusChildren = (factory: SessionFactory) => [
  {
    title: 'Approve the migration command',
    overrides: { pendingApprovals: [commandApproval()] },
  },
  {
    title: 'Update the changelog',
    overrides: {
      status: 'completed' as const,
      queue: [queuedMessage(factory, 'Then bump the version.')],
    },
  },
  {
    title: 'Rename the login helpers',
    overrides: { status: 'completed' as const },
  },
  {
    title: 'Run the end-to-end suite',
    overrides: {
      status: 'failed' as const,
      error: 'Playwright exited with code 1.',
    },
  },
  {
    title: 'Profile the bundle size',
    overrides: { status: 'interrupted' as const },
  },
  { title: 'Translate the error messages' },
  {
    title: 'Clean up feature flags',
    overrides: { status: 'stopped' as const },
  },
  { title: 'Draft the release notes', overrides: { status: 'ready' as const } },
];

export const flowsScenarios: Scenario[] = [
  flows('WF-18', 'No live flows', context => {
    const factory = createSessionFactory(context.clock, 8101);
    return { sessions: [idle(factory, 'Fix login form validation')] };
  }),
  flows(
    'WF-19',
    'One project, one workflow, graph with session rows under steps',
    context => {
      const { author, reviewer, run, steps } = standardFlow(context, 8102);
      return { sessions: [author, reviewer], runs: [run], steps };
    },
  ),
  flows('WF-20', 'Project heading with computer name and Offline', context => {
    const factory = createSessionFactory(context.clock, 8103);
    const author = running(factory, 'Harden the API rate limiter', {
      hostId: REMOTE_HOST_ID,
      directory: REMOTE_PROJECT_DIRECTORY,
    });
    const { run, steps } = checkingFlow({
      factory,
      namespace: 8103,
      author,
      hostId: REMOTE_HOST_ID,
      projectRoot: REMOTE_PROJECT_DIRECTORY,
    });
    return {
      computers: [localComputer(), sshComputer({ status: 'disconnected' })],
      sessions: [author],
      runs: [run],
      steps,
    };
  }),
  flows(
    'WF-21',
    'Workflow header: waiting for a decision in Inbox',
    context => {
      const factory = createSessionFactory(context.clock, 8104);
      const author = idle(factory, 'Login form validation');
      const run = buildRun({
        clock: context.clock,
        id: fixtureId(8104, 1),
        sessionId: author.id,
        status: 'awaiting-human',
        phase: 'pre-push',
      });
      return {
        sessions: [author],
        runs: [run],
        steps: [
          buildRecord({
            clock: context.clock,
            id: fixtureId(8104, 11),
            run,
            index: 4,
            state: 'awaiting-human',
          }),
        ],
      };
    },
  ),
  flows('WF-22', 'Workflow header: Running with counts', context => {
    const { factory, author, reviewer, run, steps } = standardFlow(
      context,
      8105,
    );
    const second = running(factory, 'Signup form validation');
    const implementing = buildRun({
      clock: context.clock,
      id: fixtureId(8105, 2),
      sessionId: second.id,
      status: 'implementing',
      phase: null,
    });
    return {
      sessions: [author, reviewer, second],
      runs: [run, implementing],
      steps,
    };
  }),
  flows('WF-23', 'Several runs of one workflow stacked', context => {
    const { factory, author, reviewer, run, steps } = standardFlow(
      context,
      8106,
    );
    const other = running(factory, 'Password reset email');
    const edited = checkingFlow({
      factory,
      namespace: 8116,
      author: other,
      workflow: withHash(standardWorkflow, 'b'),
    });
    return {
      sessions: [author, reviewer, other],
      runs: [run, edited.run],
      steps: [...steps, ...edited.steps],
    };
  }),
  flows('WF-24', 'Between steps sessions row', context => {
    const factory = createSessionFactory(context.clock, 8107);
    const first = running(factory, 'Login form validation', {
      activity: 'Editing src/login/login-form.tsx',
    });
    const second = idle(factory, 'Signup form validation');
    return {
      sessions: [first, second],
      runs: [
        buildRun({
          clock: context.clock,
          id: fixtureId(8107, 1),
          sessionId: first.id,
          status: 'implementing',
          phase: null,
        }),
        buildRun({
          clock: context.clock,
          id: fixtureId(8107, 2),
          sessionId: second.id,
          status: 'fixing',
          phase: null,
        }),
      ],
    };
  }),
  flows(
    'WF-25',
    'Step nodes by type with summaries and session rows',
    context => {
      const factory = createSessionFactory(context.clock, 8108);
      const author = running(factory, 'Checkout redesign');
      const reviewer = running(factory, 'Review the checkout diff', {
        provider: 'Claude Code',
        model: 'sonnet',
      });
      const workflow = buildWorkflow('full-stack', [
        buildStep('plan-review', 'agent', 'plan', {
          body: 'Review the plan.',
        }),
        buildStep('lint', 'command', 'pre-done', { body: 'bun run lint' }),
        buildStep('tests', 'check', 'pre-done', {
          intent: 'tests',
          body: 'Run the tests that cover the change.',
        }),
        buildStep('code-review', 'agent', 'pre-done', {
          body: 'Review the diff.',
        }),
        buildStep('owner-approval', 'human', 'pre-push', {
          body: 'Approve before push.',
        }),
        buildStep('open-pull-request', 'action', 'pre-push', {
          body: 'gh pr create --fill',
          effect: 'external',
        }),
        buildStep('wait-for-checks', 'wait-ci', 'pre-push'),
      ]);
      const run = buildRun({
        clock: context.clock,
        id: fixtureId(8108, 1),
        sessionId: author.id,
        status: 'checking',
        workflow,
      });
      return {
        sessions: [author, reviewer],
        runs: [run],
        steps: [
          buildRecord({
            clock: context.clock,
            id: fixtureId(8108, 11),
            run,
            index: 1,
            state: 'passed',
          }),
          buildRecord({
            clock: context.clock,
            id: fixtureId(8108, 12),
            run,
            index: 2,
            state: 'running',
          }),
          buildRecord({
            clock: context.clock,
            id: fixtureId(8108, 13),
            run,
            index: 3,
            state: 'running',
            sessionId: reviewer.id,
          }),
        ],
      };
    },
  ),
  flows('WF-26', 'Session row with the orchestration jump control', context => {
    const { factory, author, reviewer, run, steps } = standardFlow(
      context,
      8109,
    );
    const workers = ['Audit the form labels', 'Check focus order'].map(title =>
      running(factory, title, {
        role: 'worker',
        parentId: author.id,
        parentRunId: author.runId,
      }),
    );
    return {
      sessions: [author, reviewer, ...workers],
      runs: [run],
      steps,
    };
  }),
  flows(
    'WF-27',
    'More session rows than the visible cap scroll under a step',
    context => {
      const factory = createSessionFactory(context.clock, 8110);
      const titles = [
        'Login form validation',
        'Signup form validation',
        'Password reset email',
        'Profile avatar upload',
        'Billing address form',
        'Two-factor setup',
        'Team invite flow',
      ];
      const authors = titles.map(title => running(factory, title));
      const built = authors.map((author, index) =>
        checkingFlow({ factory, namespace: 8120 + index, author }),
      );
      return {
        sessions: authors,
        runs: built.map(item => item.run),
        steps: built.flatMap(item => item.steps),
      };
    },
  ),
  flows('WF-28', 'Condition edges: success, failure and any', context => {
    const factory = createSessionFactory(context.clock, 8111);
    const author = running(factory, 'Login form validation');
    const workflow = chained(
      'recovering-checks',
      [
        ...sequence(['typecheck', 'unit-tests']),
        buildStep('collect-logs', 'command', 'pre-done', {
          body: 'bun run logs:collect',
        }),
        buildStep('code-review', 'agent', 'pre-done', {
          body: 'Review the diff.',
        }),
      ],
      [
        { from: 'typecheck', to: 'unit-tests', when: 'success' },
        { from: 'unit-tests', to: 'code-review', when: 'success' },
        { from: 'unit-tests', to: 'collect-logs', when: 'failure' },
        { from: 'collect-logs', to: 'code-review', when: 'any' },
      ],
    );
    const { run, steps } = checkingFlow({
      factory,
      namespace: 8111,
      author,
      workflow,
    });
    return { sessions: [author], runs: [run], steps };
  }),
  flows(
    'WF-29',
    'Wide graph with horizontal scroll and zoom controls',
    context => {
      const factory = createSessionFactory(context.clock, 8112);
      const author = running(factory, 'Monorepo upgrade');
      const names = [
        'install',
        'codegen',
        'typecheck',
        'lint',
        'unit-tests',
        'integration-tests',
        'build',
        'bundle-size',
        'smoke',
      ];
      const workflow = chained(
        'monorepo-checks',
        sequence(names),
        names
          .slice(1)
          .map((to, index) => ({ from: names[index]!, to, when: 'success' })),
      );
      const { run, steps } = checkingFlow({
        factory,
        namespace: 8112,
        author,
        workflow,
      });
      return { sessions: [author], runs: [run], steps };
    },
  ),
  flows(
    'WF-30',
    'Orchestration trees for ad hoc coordinators above the flows',
    context => {
      const { factory, author, reviewer, run, steps } = standardFlow(
        context,
        8113,
      );
      return {
        sessions: [
          author,
          reviewer,
          ...coordinatorTree(factory, 'Coordinate the release prep', [
            { title: 'Update the changelog' },
            { title: 'Bump the dependencies' },
          ]),
        ],
        runs: [run],
        steps,
      };
    },
  ),
  flows(
    'WF-31',
    'Orchestration node statuses from Running to Ready',
    context => {
      const factory = createSessionFactory(context.clock, 8114);
      const sessions = coordinatorTree(
        factory,
        'Coordinate the login overhaul',
        statusChildren(factory),
      );
      const restarted = sessions.find(
        item => item.title === 'Translate the error messages',
      )!;
      return {
        sessions,
        wakeStates: new Map([
          [entityKey(restarted), wakeState({ reason: 'restart' })],
        ]),
      };
    },
  ),
  flows(
    'WF-32',
    'Orchestration nodes with Inbox and Decision buttons',
    context => {
      const factory = createSessionFactory(context.clock, 8115);
      const sessions = coordinatorTree(factory, 'Coordinate the API cleanup', [
        {
          title: 'Remove the deprecated endpoints',
          overrides: { pendingApprovals: [commandApproval()] },
        },
        {
          title: 'Migrate the session store',
          overrides: {
            pendingApprovals: [commandApproval({ id: 'approval-command-2' })],
          },
        },
      ]);
      return {
        sessions,
        parentRouted: [entityKey(sessions[2]!)],
      };
    },
  ),
  flows(
    'WF-33',
    'Orchestration wake text: waiting for children, updates waiting, continue required',
    context => {
      const factory = createSessionFactory(context.clock, 8117);
      const roots = [
        'Coordinate the docs refresh',
        'Coordinate the test cleanup',
        'Coordinate the icon migration',
      ].map(title =>
        coordinatorTree(factory, title, [{ title: `${title} worker` }], {
          status: 'completed',
        }),
      );
      const [first, second, third] = roots.map(tree => tree[0]!);
      return {
        sessions: roots.flat(),
        wakeStates: new Map([
          [entityKey(first!), wakeState()],
          [entityKey(second!), wakeState({ pending: 2 })],
          [entityKey(third!), wakeState({ continueRequired: true })],
        ]),
      };
    },
  ),
  flows('WF-34', 'Nested orchestration children with depth', context => {
    const factory = createSessionFactory(context.clock, 8118);
    const [root, child] = coordinatorTree(
      factory,
      'Coordinate the payments rewrite',
      [{ title: 'Rewrite the invoice module' }],
    );
    const grandchildren = ['Port the tax rules', 'Port the PDF renderer'].map(
      title =>
        running(factory, title, {
          role: 'worker',
          parentId: child!.id,
          parentRunId: child!.runId,
        }),
    );
    return { sessions: [root!, child!, ...grandchildren] };
  }),
  flows('WF-35', 'Orchestration grouped by several computers', context => {
    const factory = createSessionFactory(context.clock, 8119);
    return {
      computers: [
        localComputer(),
        sshComputer(),
        secondSshComputer({
          status: 'disconnected',
          lastSyncedAt: context.clock.minutesAgo(20),
        }),
      ],
      sessions: [
        ...coordinatorTree(factory, 'Coordinate the UI polish', [
          { title: 'Polish the settings page' },
        ]),
        ...coordinatorTree(
          factory,
          'Coordinate the API hardening',
          [{ title: 'Add rate limits' }],
          { hostId: REMOTE_HOST_ID, directory: REMOTE_PROJECT_DIRECTORY },
        ),
        ...coordinatorTree(
          factory,
          'Coordinate the GPU benchmarks',
          [{ title: 'Run the inference benchmark' }],
          {
            hostId: SECOND_REMOTE_HOST_ID,
            directory: SECOND_PROJECT_DIRECTORY,
          },
        ),
      ],
    };
  }),
  flows('WF-36', 'Flow page with orchestration trees only', context => {
    const factory = createSessionFactory(context.clock, 8130);
    return {
      sessions: [
        ...coordinatorTree(factory, 'Coordinate the release prep', [
          { title: 'Update the changelog' },
          { title: 'Bump the dependencies' },
        ]),
        ...coordinatorTree(factory, 'Coordinate the docs refresh', [
          { title: 'Rewrite the getting started guide' },
        ]),
      ],
    };
  }),
];
