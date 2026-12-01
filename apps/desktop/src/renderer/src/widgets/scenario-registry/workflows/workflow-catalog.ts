import {
  definitionCatalogSchema,
  resolvedStepSchema,
  resolvedWorkflowSchema,
  type DefinitionCatalog,
  type DefinitionIssue,
  type ResolvedStep,
  type ResolvedWorkflow,
  type StepPhase,
  type StepType,
} from '@nesvo/contracts';
import { FIXTURE_HASH } from '../fixtures/fixture-id';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';

export const GLOBAL_ROOT = 'C:/Users/dev/.nesvo';
export const PROJECT_ROOT = `${PROJECT_DIRECTORY}/.agents`;

type Scope = 'global' | 'project';

const rootOf = (scope: Scope) =>
  scope === 'global' ? GLOBAL_ROOT : PROJECT_ROOT;

export const definitionPath = (
  scope: Scope,
  kind: 'steps' | 'workflows',
  name: string,
) => `${rootOf(scope)}/${kind}/${name}.md`;

const source = (scope: Scope, kind: 'steps' | 'workflows', name: string) => ({
  scope,
  path: definitionPath(scope, kind, name),
  contentHash: FIXTURE_HASH,
});

type StepInput = Partial<Omit<ResolvedStep, 'source'>> & {
  scope?: Scope;
};

export const buildStep = (
  name: string,
  type: StepType,
  phase: StepPhase,
  { scope = 'project', ...overrides }: StepInput = {},
): ResolvedStep =>
  resolvedStepSchema.parse({
    name,
    type,
    phase,
    body: '',
    source: source(scope, 'steps', name),
    notes: [],
    ...overrides,
  });

type WorkflowInput = Partial<Omit<ResolvedWorkflow, 'source' | 'steps'>> & {
  scope?: Scope;
  edges?: string[];
};

export const buildWorkflow = (
  name: string,
  steps: ResolvedStep[],
  { scope = 'project', ...overrides }: WorkflowInput = {},
): ResolvedWorkflow =>
  resolvedWorkflowSchema.parse({
    name,
    description: '',
    body: '',
    source: source(scope, 'workflows', name),
    notes: [],
    steps,
    ...overrides,
  });

export const planReview = buildStep('plan-review', 'agent', 'plan', {
  body: 'Read the task spec and the plan. Return pass when the plan covers every acceptance criterion.',
});

export const typecheck = buildStep('typecheck', 'command', 'pre-done', {
  body: 'bun run typecheck',
  timeout: '15m',
  retries: 1,
  on_fail: 'fix',
});

export const unitTests = buildStep('unit-tests', 'command', 'pre-done', {
  body: 'bun run test --filter changed',
  timeout: '20m',
  on_fail: 'fix',
  needs: ['env:DATABASE_URL'],
});

export const codeReview = buildStep('code-review', 'agent', 'pre-done', {
  body: 'Review the diff for correctness, naming and missing tests. Return fail with findings when a change is needed.',
  scope: 'global',
});

export const ownerApproval = buildStep('owner-approval', 'human', 'pre-push', {
  body: 'Approve the change before it is pushed.',
});

export const openPullRequest = buildStep(
  'open-pull-request',
  'action',
  'pre-push',
  {
    body: 'gh pr create --fill',
    effect: 'external',
  },
);

export const standardSteps = [
  planReview,
  typecheck,
  unitTests,
  codeReview,
  ownerApproval,
  openPullRequest,
];

export const standardWorkflow = buildWorkflow('standard', standardSteps, {
  description: 'Plan review, checks, code review and owner approval.',
});

export const quickFixWorkflow = buildWorkflow('quick-fix', [typecheck], {
  description: 'Typecheck only.',
});

export const releaseWorkflow = buildWorkflow(
  'release',
  [typecheck, unitTests, ownerApproval, openPullRequest],
  { description: 'Checks, changelog and owner sign-off.', scope: 'global' },
);

type CatalogInput = Partial<DefinitionCatalog> & {
  workflows?: ResolvedWorkflow[];
};

export const buildCatalog = ({
  workflows = [standardWorkflow, quickFixWorkflow, releaseWorkflow],
  steps,
  ...overrides
}: CatalogInput = {}): DefinitionCatalog =>
  definitionCatalogSchema.parse({
    roots: { global: GLOBAL_ROOT, project: PROJECT_ROOT },
    steps: steps ?? [
      ...new Map(
        workflows.flatMap(item => item.steps).map(step => [step.name, step]),
      ).values(),
    ],
    workflows,
    specs: [
      {
        workflow: 'standard',
        title: 'Login form validation',
        source: {
          scope: 'project',
          path: `${PROJECT_ROOT}/tasks/login-form.md`,
          contentHash: FIXTURE_HASH,
        },
      },
    ],
    issues: [],
    ...overrides,
  });

export const catalogIssues: DefinitionIssue[] = [
  {
    severity: 'error',
    path: definitionPath('project', 'steps', 'unit-tests'),
    line: 4,
    message: 'Step "unit-tests": Use a duration such as 90s, 15m or 2h.',
  },
  {
    severity: 'warning',
    path: definitionPath('project', 'workflows', 'standard'),
    line: 12,
    message:
      'Step "open-pull-request" has an external effect without a human step upstream on every path.',
  },
  {
    severity: 'error',
    path: `${PROJECT_ROOT}/workflows/nested/very-long-folder-name-for-a-generated-release-train-workflow-definition.md`,
    line: 128,
    message:
      'Workflow file could not be parsed: the frontmatter block is not closed with three dashes before the body starts.',
  },
];
