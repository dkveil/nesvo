import type {
  DesktopWorkflowStepRecord,
  ResolvedStep,
  WorkflowEdgeCondition,
} from '@nesvo/contracts';
import type { ScenarioContext } from '../scenario';
import { fixtureId } from '../fixtures/fixture-id';
import {
  buildCatalog,
  buildStep,
  buildWorkflow,
  codeReview,
  ownerApproval,
  typecheck,
  unitTests,
} from './workflow-catalog';
import { buildRecord, buildRun } from './workflow-run-fixtures';

type Edge = {
  from: string;
  to: string;
  when: WorkflowEdgeCondition;
  predicate?: string;
};

export const graphWorkflow = (
  name: string,
  steps: ResolvedStep[],
  edges: Edge[],
  description = '',
) =>
  buildWorkflow(name, steps, {
    description,
    graph: { explicit: true, edges },
  });

const command = (name: string, body: string, phase = 'pre-done' as const) =>
  buildStep(name, 'command', phase, { body });

const collectLogs = command('collect-logs', 'bun run logs:collect');
const qaReview = buildStep('qa-review', 'agent', 'pre-done', {
  body: 'Try the change as a user and report regressions.',
});
const publishDocs = command('publish-docs', 'gh release upload docs.zip');

export const flawedWorkflow = graphWorkflow(
  'review-gates',
  [typecheck, codeReview, qaReview, ownerApproval, collectLogs, publishDocs],
  [
    { from: 'typecheck', to: 'code-review', when: 'success' },
    { from: 'typecheck', to: 'qa-review', when: 'success' },
    { from: 'code-review', to: 'owner-approval', when: 'success' },
    { from: 'owner-approval', to: 'collect-logs', when: 'failure' },
    { from: 'qa-review', to: 'publish-docs', when: 'success' },
  ],
  'Reviews in parallel with an approval gate.',
);

export const routedWorkflow = graphWorkflow(
  'recovering-checks',
  [typecheck, unitTests, collectLogs, codeReview],
  [
    {
      from: 'typecheck',
      to: 'unit-tests',
      when: 'success',
      predicate: 'steps.typecheck.outputs.stack == "typescript"',
    },
    { from: 'unit-tests', to: 'code-review', when: 'success' },
    { from: 'unit-tests', to: 'collect-logs', when: 'failure' },
    { from: 'collect-logs', to: 'code-review', when: 'any' },
  ],
  'Collects logs when the tests fail.',
);

export const allTypesSteps: ResolvedStep[] = [
  buildStep('plan-review', 'agent', 'plan', { body: 'Review the plan.' }),
  command('lint-fix', 'bun run lint --fix'),
  buildStep('tests', 'check', 'pre-done', {
    intent: 'tests',
    body: 'Run the tests that cover the change.',
  }),
  buildStep('lint-loop', 'until', 'pre-done', {
    repeat: ['lint-fix'],
    condition: 'steps.lint-fix.outputs.status == "clean"',
    max_iterations: 3,
  }),
  buildStep('secrets-probe', 'probe', 'pre-done', { probe: 'secrets' }),
  buildStep('docs-audit', 'session', 'pre-done', {
    session: {
      provider: 'Codex',
      model: 'gpt-5.5',
      mode: 'read-only',
      title: 'Audit the docs for the change',
    },
    body: 'List outdated docs for this change.',
  }),
  buildStep('translate', 'fan-out', 'pre-done', {
    session: {
      provider: 'Codex',
      model: 'gpt-5.5',
      mode: 'supervised',
      title: 'Translate the strings to {{ item }}',
    },
    items: { kind: 'inline', values: ['de', 'fr', 'pl'] },
    policy: {
      max_parallel: 2,
      min_free_ram_mb: 512,
      min_plan_remaining_percent: 10,
      on_fail: 'continue',
    },
    body: 'Translate the new strings into {{ item }}.',
  }),
  buildStep('owner-approval', 'human', 'pre-push', {
    body: 'Approve before push.',
  }),
  buildStep('sync-ticket', 'external-task', 'pre-push', {
    external_task: { adapter: 'linear-sync', inputs: {} },
  }),
  buildStep('open-pull-request', 'action', 'pre-push', {
    body: 'gh pr create --fill',
    effect: 'external',
  }),
  buildStep('wait-for-checks', 'wait-ci', 'pre-push'),
];

const GRID_COLUMN_PX = 330;
const GRID_ROW_PX = 96;

type Layout = Record<string, [number, number]>;

const columnLayout = (steps: ResolvedStep[]): Layout => {
  const rows = new Map<string, number>();
  const columns = { plan: 0, 'pre-done': 1, 'pre-push': 2 } as const;
  const layout: Layout = {};
  for (const step of steps) {
    const row = rows.get(step.phase) ?? 0;
    rows.set(step.phase, row + 1);
    layout[step.name] = [
      columns[step.phase] * GRID_COLUMN_PX,
      row * GRID_ROW_PX,
    ];
  }
  return layout;
};

const gridLayout = (steps: ResolvedStep[], columns: number): Layout => {
  const layout: Layout = {};
  steps.forEach((step, index) => {
    layout[step.name] = [
      (index % columns) * GRID_COLUMN_PX,
      Math.floor(index / columns) * GRID_ROW_PX,
    ];
  });
  return layout;
};

export const allTypesWorkflow = buildWorkflow(
  'every-step-type',
  allTypesSteps,
  {
    description: 'One step of every type.',
    layout: columnLayout(allTypesSteps),
  },
);

export const longStep = buildStep(
  'verify-generated-openapi-client-matches-the-contract-snapshot',
  'command',
  'pre-done',
  {
    body: 'bunx openapi-diff --fail-on-incompatible ./contracts/openapi.snapshot.yaml ./apps/api/public/openapi.yaml --format markdown',
  },
);

export const longNameWorkflow = buildWorkflow('contract-checks', [
  typecheck,
  longStep,
]);

export const overlayStates: DesktopWorkflowStepRecord['state'][] = [
  'running',
  'awaiting-human',
  'passed',
  'failed',
  'blocked',
  'done',
  'error',
  'skipped',
  'interrupted',
  'uncertain',
  'unreached',
];

const stateStepName = (state: string) => `step-${state}`;

const overlaySteps = [
  command('step-pending', 'bun run pending'),
  ...overlayStates.map(state =>
    command(stateStepName(state), `bun run ${state}`),
  ),
];

export const overlayWorkflow = buildWorkflow('run-states', overlaySteps, {
  layout: gridLayout(overlaySteps, 3),
  graph: { explicit: true, edges: [] },
});

export const overlayCatalog = () =>
  buildCatalog({ workflows: [overlayWorkflow] });

export const overlayRun = (context: ScenarioContext) => {
  const run = buildRun({
    clock: context.clock,
    id: fixtureId(8201, 1),
    sessionId: fixtureId(8201, 2),
    status: 'checking',
    workflow: overlayWorkflow,
  });
  const steps = overlayStates.map((state, index) =>
    buildRecord({
      clock: context.clock,
      id: fixtureId(8201, 10 + index),
      run,
      index: index + 1,
      state,
    }),
  );
  return { run, steps };
};

export const attemptsRun = (context: ScenarioContext) => {
  const run = buildRun({
    clock: context.clock,
    id: fixtureId(8202, 1),
    sessionId: fixtureId(8202, 2),
    status: 'checking',
    overrides: {
      lane: {
        requested: null,
        effective: 'light',
        rationale: 'The change touches 3 files and 40 lines.',
        planMessageId: null,
      },
    },
  });
  const record = (
    index: number,
    state: DesktopWorkflowStepRecord['state'],
    attempt: number,
    id: number,
  ) =>
    buildRecord({
      clock: context.clock,
      id: fixtureId(8202, id),
      run,
      index,
      state,
      attempt,
    });
  return {
    run,
    steps: [
      record(0, 'passed', 1, 10),
      record(1, 'failed', 1, 11),
      record(1, 'failed', 2, 12),
      record(1, 'passed', 3, 13),
      record(2, 'running', 2, 14),
    ],
  };
};
