import type {
  Computer,
  DesktopScheduledJob,
  ResolvedStep,
} from '@nesvo/contracts';
import { editorEdge } from '@/entities/workflow-graph';
import {
  EdgeInspector,
  StartInspector,
  WorkflowInspector,
  type AutomationInput,
  type InspectorIssue,
} from '@/widgets/workflow-graph-editor/inspector';
import type { Scenario, ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { buildProviderStates } from '../fixtures/provider-states';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import {
  byLabel,
  focusVisible,
  press,
  pressKey,
  query,
  queryAll,
  settle,
  typeInto,
  waitFor,
} from '../scenario-play';
import { EditorHarness } from './editor-harness';
import { pressButton } from './editor-play';
import { allTypesSteps } from './editor-fixtures';
import { GateRulesSlot, StepHarness } from './inspector-harness';
import { chooseOption, chooseRadio, openGroup } from './inspector-play';
import { retiredRule, reviewRules, workflowJob } from './memory-fixtures';
import {
  buildCatalog,
  buildStep,
  codeReview,
  ownerApproval,
  typecheck,
} from './workflow-catalog';

const PANEL_HEIGHT = 900;
const noop = () => undefined;

const panel = (
  id: string,
  name: string,
  render: Scenario['render'],
  play?: Scenario['play'],
): Scenario => ({
  id,
  name,
  width: 'panel',
  height: PANEL_HEIGHT,
  render,
  ...(play ? { play } : {}),
});

const stepOfType = (name: string) =>
  allTypesSteps.find(step => step.name === name)!;

type StartInput = {
  context: ScenarioContext;
  automations?: DesktopScheduledJob[];
  computers?: Computer[];
  workflowName?: string;
  onSave?: (input: AutomationInput) => Promise<void>;
  fullAccess?: boolean;
};

const start = ({
  context,
  automations = [],
  computers = [localComputer()],
  workflowName = 'standard',
  onSave = async () => undefined,
  fullAccess = false,
}: StartInput) => (
  <div className="flex min-h-0 flex-1 flex-col">
    <StartInspector
      hostId="local"
      directory={PROJECT_DIRECTORY}
      workflowName={workflowName}
      specs={buildCatalog().specs}
      automations={automations}
      computers={computers}
      statuses={
        fullAccess
          ? withFullAccess(context)
          : buildProviderStates(context.clock)
      }
      onSaveAutomation={onSave}
      onRefresh={noop}
    />
  </div>
);

const withFullAccess = (context: ScenarioContext) => {
  const statuses = buildProviderStates(context.clock);
  const claude = statuses['Claude Code'];
  return {
    ...statuses,
    'Claude Code': {
      ...claude,
      status: claude.status && {
        ...claude.status,
        modes: [...claude.status.modes, 'full-access' as const],
      },
    },
  };
};

const jobs = (context: ScenarioContext) => [
  workflowJob(context.clock, 1, 'Nightly standard run'),
  workflowJob(context.clock, 2, 'Weekday morning checks', {
    schedule: { kind: 'weekly', weekday: 1, time: '08:30' },
    provider: 'claude',
    model: 'sonnet',
  }),
];

const rejectSave = async () => {
  throw new Error('The automation changed on Studio Mac. Refresh and retry.');
};

const openSchedule = (kind?: string) => async (root: HTMLElement) => {
  await pressButton(root, 'Add schedule');
  if (kind) await chooseRadio(root, kind);
};

const chooseMode = (label: string) => async (root: HTMLElement) => {
  await openSchedule()(root);
  const trigger = await waitFor(() => query(root, '[id$="schedule-mode"]'));
  await chooseOption(trigger, label);
};

const step = (
  id: string,
  name: string,
  value: ResolvedStep,
  options: Partial<Parameters<typeof StepHarness>[0]> = {},
  play?: Scenario['play'],
) =>
  panel(
    id,
    name,
    context => (
      <StepHarness
        step={value}
        statuses={buildProviderStates(context.clock)}
        {...options}
      />
    ),
    play,
  );

const openGroups =
  (...titles: string[]) =>
  async (root: HTMLElement) => {
    for (const title of titles) await openGroup(root, title);
  };

const agent = (overrides: Partial<ResolvedStep> = {}) =>
  buildStep('code-review', 'agent', 'pre-done', {
    body: 'Review the diff for correctness, naming and missing tests.',
    ...overrides,
  });

const fanOut = (overrides: Partial<ResolvedStep> = {}) => ({
  ...stepOfType('translate'),
  ...overrides,
});

const formIssue: InspectorIssue = {
  severity: 'error',
  path: '',
  line: null,
  message:
    'Step "typecheck": the host could not resolve the working folder of this step.',
};

export const inspectorScenarios: Scenario[] = [
  panel('WF-89', 'Start inspector: manual start and automations', context =>
    start({ context, automations: jobs(context) }),
  ),
  panel('WF-90', 'Start inspector: automation paused', context =>
    start({
      context,
      automations: [
        workflowJob(context.clock, 3, 'Nightly standard run', {
          active: false,
        }),
      ],
    }),
  ),
  panel(
    'WF-91',
    'Start inspector: no automation starts this workflow',
    context => start({ context }),
  ),
  panel('WF-92', 'Start inspector: disconnected', context =>
    start({
      context,
      automations: jobs(context),
      computers: [localComputer({ status: 'disconnected' })],
    }),
  ),
  panel(
    'WF-93',
    'Start inspector: save the workflow before you schedule it',
    context => start({ context, workflowName: '' }),
  ),
  panel(
    'WF-94a',
    'Schedule form: interval',
    context => start({ context }),
    openSchedule('Interval'),
  ),
  panel(
    'WF-94b',
    'Schedule form: daily',
    context => start({ context }),
    openSchedule('Daily'),
  ),
  panel(
    'WF-94c',
    'Schedule form: weekly',
    context => start({ context }),
    openSchedule('Weekly'),
  ),
  panel(
    'WF-95a',
    'Schedule form: validation notes',
    context => start({ context }),
    async root => {
      await openSchedule('Interval')(root);
      typeInto(query(root, '[id$="schedule-name"]'), '');
      typeInto(query(root, '[id$="schedule-minutes"]'), '0');
      await settle();
      press(
        query(root, 'form[aria-label="Add schedule"] button[type="submit"]'),
      );
      await settle();
    },
  ),
  panel(
    'WF-95b',
    'Schedule form: save failure',
    context => start({ context, onSave: rejectSave }),
    async root => {
      await openSchedule()(root);
      press(
        query(root, 'form[aria-label="Add schedule"] button[type="submit"]'),
      );
      await settle();
    },
  ),
  panel(
    'WF-96a',
    'Schedule form: read-only author mode hint',
    context => start({ context }),
    openSchedule(),
  ),
  panel(
    'WF-96b',
    'Schedule form: full access needs the setting',
    context => start({ context, fullAccess: true }),
    chooseMode('Full access'),
  ),
  panel(
    'WF-96c',
    'Schedule form: saving approves the mode',
    context => start({ context }),
    chooseMode('Accept edits'),
  ),
  panel(
    'WF-97',
    'Start inspector: automation toggle failure',
    context =>
      start({ context, automations: jobs(context), onSave: rejectSave }),
    async root => {
      press(
        await waitFor(() => query(root, '[data-automation] [role="switch"]')),
      );
      await settle();
    },
  ),
  {
    id: 'WF-98',
    name: 'Workflow settings: name, description, notes, deep review and decision memory',
    width: 'wide',
    height: PANEL_HEIGHT,
    render: context => (
      <EditorHarness
        context={context}
        catalog={buildCatalog()}
        workflowName="standard"
      />
    ),
    play: async root => {
      await waitFor(() => query(root, '[data-editor-node]'));
      await pressButton(root, 'Settings');
    },
  },
  panel('WF-99', 'Workflow inspector: name locked on edit', () => (
    <WorkflowInspector
      name="standard"
      description="Plan review, checks, code review and owner approval."
      body="Run on every task that touches the login area."
      scope="project"
      mode="edit"
      issues={[]}
      onChange={noop}
    />
  )),
  panel('WF-100', 'Workflow inspector: form notes', () => (
    <WorkflowInspector
      name="Release Train"
      description="Checks, changelog and owner sign-off."
      body=""
      scope="global"
      mode="create"
      issues={[
        {
          severity: 'error',
          path: '',
          line: null,
          message:
            'Workflow lanes: the light lane omits "code-review", which is required.',
        },
        {
          severity: 'warning',
          path: '',
          line: null,
          message:
            'Steps "code-review" and "qa-review" run one after the other in the workflow session.',
        },
      ]}
      onChange={noop}
    />
  )),
  panel('WF-101', 'Edge inspector: outcome, runs on and when', () => (
    <EdgeInspector
      edge={editorEdge({
        from: 'typecheck',
        to: 'unit-tests',
        when: 'success',
        predicate: 'steps.typecheck.outputs.stack == "typescript"',
      })}
      sourceType="command"
      onChange={noop}
      onPredicate={noop}
      onDelete={noop}
    />
  )),
  panel(
    'WF-102',
    'Edge inspector: human source with failure routing refused',
    () => (
      <EdgeInspector
        edge={editorEdge({
          from: 'owner-approval',
          to: 'collect-logs',
          when: 'failure',
        })}
        sourceType="human"
        onChange={noop}
        onPredicate={noop}
        onDelete={noop}
      />
    ),
    async root => {
      const failure = await waitFor(() =>
        queryAll(root, '[role="radio"]').find(item =>
          item.textContent?.includes('failure'),
        ),
      );
      focusVisible(failure?.parentElement ?? null);
    },
  ),
  step(
    'WF-103',
    'Step inspector: command step',
    typecheck,
    {},
    openGroups('Step'),
  ),
  step(
    'WF-104',
    'Step inspector: check step with intent and portable check',
    stepOfType('tests'),
  ),
  step('WF-105', 'Step inspector: agent step', agent({ mode: 'supervised' })),
  step(
    'WF-106a',
    'Agent step in the workflow session',
    agent({ mode: 'supervised' }),
  ),
  step(
    'WF-106b',
    'Agent step in its own session',
    agent({
      runs_in: 'new',
      mode: 'accept-edits',
      provider: 'Claude Code',
      model: 'sonnet',
    }),
    {},
    openGroups('Session'),
  ),
  step(
    'WF-107',
    'Agent step: capability needs its own session and a mode',
    agent(),
    {},
    async root => {
      await openGroup(root, 'Capabilities');
      const browser = await waitFor(() =>
        queryAll(root, '[role="radio"], [role="checkbox"], button').find(
          item => item.textContent?.trim() === 'Browser',
        ),
      );
      focusVisible(browser?.parentElement ?? null);
    },
  ),
  step(
    'WF-108',
    'Agent step: read-only check',
    agent({ commands: ['gh pr view', 'git log'] }),
  ),
  step(
    'WF-109',
    'Agent step: provider same as the workflow',
    agent({ runs_in: 'new', mode: 'supervised' }),
    {},
    openGroups('Session'),
  ),
  step(
    'WF-110',
    'Agent step: session control and capability summary',
    agent({
      runs_in: 'new',
      mode: 'supervised',
      provider: 'Codex',
      model: 'gpt-5.5',
      session_control: true,
      browser: true,
      skills: ['code-review', 'release-notes'],
      mcp: ['github'],
    }),
    {},
    openGroups('Capabilities'),
  ),
  step(
    'WF-111',
    'Agent step: gate rules assigned',
    codeReview,
    { afterFields: <GateRulesSlot step="code-review" rules={reviewRules} /> },
    openGroups('Gate rules'),
  ),
  step(
    'WF-112',
    'Agent step: no gate rules',
    codeReview,
    { afterFields: <GateRulesSlot step="code-review" rules={[]} /> },
    openGroups('Gate rules'),
  ),
  step(
    'WF-113',
    'Agent step: retired gate rule',
    codeReview,
    {
      afterFields: (
        <GateRulesSlot
          step="code-review"
          rules={[retiredRule, reviewRules[0]!]}
        />
      ),
    },
    openGroups('Gate rules'),
  ),
  step(
    'WF-114',
    'Step inspector: human step prepares for review and does not retry',
    ownerApproval,
    {},
    openGroups('Run behaviour'),
  ),
  step(
    'WF-115',
    'Step inspector: action with an external effect and a waived human gate',
    buildStep('deploy-preview', 'action', 'pre-push', {
      body: 'vercel deploy --prebuilt',
      effect: 'external',
      waive_human_gate: true,
    }),
  ),
  step(
    'WF-116',
    'Step inspector: external task with adapter and branch',
    buildStep('sync-ticket', 'external-task', 'pre-push', {
      external_task: {
        adapter: 'linear-sync',
        inputs: {},
        branch: 'release/2026-12',
      },
    }),
  ),
  step(
    'WF-117',
    'Step inspector: wait for PR checks',
    buildStep('wait-for-checks', 'wait-ci', 'pre-push', {
      pr: 'steps.open-pull-request.outputs.url',
      poll_interval: '30s',
    }),
  ),
  step('WF-118', 'Step inspector: loop until', stepOfType('lint-loop')),
  step('WF-119', 'Step inspector: diff probe', stepOfType('secrets-probe')),
  step(
    'WF-120',
    'Step inspector: child session step',
    stepOfType('docs-audit'),
  ),
  step(
    'WF-121a',
    'Fan-out step: inline items, parallel limits and a ready model catalog',
    fanOut(),
    {},
    openGroups('Items', 'Limits'),
  ),
  {
    ...step(
      'WF-121b',
      'Fan-out step: items from a step output while models load',
      fanOut({
        items: {
          kind: 'output',
          reference: 'steps.plan-review.outputs.locales',
        },
      }),
    ),
    render: context => (
      <StepHarness
        step={fanOut({
          items: {
            kind: 'output',
            reference: 'steps.plan-review.outputs.locales',
          },
        })}
        statuses={buildProviderStates(context.clock, {
          Codex: { loading: true, error: '', status: null },
        })}
      />
    ),
  },
  {
    ...step('WF-121c', 'Fan-out step: model catalog unavailable', fanOut()),
    render: context => (
      <StepHarness
        step={fanOut()}
        statuses={buildProviderStates(context.clock, {
          Codex: {
            loading: false,
            error: 'Codex is not installed on this computer.',
            status: null,
          },
        })}
      />
    ),
  },
  step(
    'WF-122',
    'Child step custom recovery: lost, limit and failed',
    {
      ...stepOfType('docs-audit'),
      retries: 1,
      retry_on: ['lost', 'limit', 'failed'],
    },
    {},
    openGroups('Run behaviour'),
  ),
  step(
    'WF-123',
    'Retry backoff and safe to repeat',
    { ...typecheck, retries: 2, retry_backoff: '10s', idempotent: true },
    {},
    openGroups('Run behaviour'),
  ),
  step(
    'WF-124',
    'Phase change warning for a step used by other workflows',
    typecheck,
    { usedBy: ['quick-fix', 'release'] },
    async root => {
      await openGroup(root, 'Step');
      await chooseOption(
        await waitFor(() => query(root, '[id$="step-phase"]')),
        'Before push',
      );
    },
  ),
  step('WF-125', 'Step body near the length limit', {
    ...typecheck,
    body: `bun run typecheck\n${'# generated check list\n'.repeat(10_500)}`,
  }),
  step(
    'WF-126',
    'Skill chooser note for an unfinished slash query',
    agent({ body: 'Review the diff for correctness.\n/rev' }),
  ),
  step(
    'WF-127',
    'Saved in scope for a shared step',
    typecheck,
    { usedBy: ['quick-fix', 'release'] },
    openGroups('Saved in'),
  ),
  step(
    'WF-128',
    'Review flags',
    buildStep('deploy-preview', 'action', 'pre-push', {
      body: 'vercel deploy --prebuilt',
      effect: 'external',
      waive_human_gate: true,
    }),
    {},
    openGroups('Review flags'),
  ),
  step(
    'WF-129',
    'Step form notes with the disabled Save hint',
    { ...typecheck, timeout: '0s' },
    { issues: [formIssue] },
    async root => {
      const save = await waitFor(() =>
        queryAll(root, 'button[type="submit"]').find(
          button => button.textContent?.trim() === 'Save step',
        ),
      );
      focusVisible(save?.parentElement ?? null);
    },
  ),
  {
    ...step('WF-130a', 'Discard a draft step', typecheck),
    render: context => (
      <StepHarness
        step={{ ...typecheck, name: 'lint' }}
        mode="create"
        statuses={buildProviderStates(context.clock)}
      />
    ),
  },
  step('WF-130b', 'Remove a step from the workflow', typecheck),
  step(
    'WF-131',
    'Needs field with a duplicate environment variable',
    { ...typecheck, needs: ['env:API_TOKEN'] },
    {},
    async root => {
      await openGroup(root, 'Run behaviour');
      typeInto(byLabel(root, 'Environment variable'), 'API_TOKEN');
      await settle();
      pressKey(byLabel(root, 'Environment variable'), 'Enter');
      await settle();
    },
  ),
  step('WF-132', 'Preferred commands for a portable check', {
    ...stepOfType('tests'),
    preferred: {
      typescript: { runner: 'package-script', script: 'test:unit' },
    },
  }),
];
