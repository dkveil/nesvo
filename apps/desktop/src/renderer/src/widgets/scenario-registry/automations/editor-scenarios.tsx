import {
  claudeAutonomySchema,
  codeReviewSettingsSchema,
  trackedRepositorySchema,
  type Computer,
} from '@nesvo/contracts';
import { AutomationEditor } from '@/features/edit-automation/automation-editor';
import {
  automationValues,
  REVIEW_CHECK_COMMAND,
  type AutomationValues,
} from '@/features/edit-automation/automation-form';
import type { ScheduledJob } from '@/entities/scheduled-job';
import { localComputer, sshComputer } from '../fixtures/computers';
import { FixtureEnvironment } from '../fixtures/fixture-environment';
import { buildProviderStates } from '../fixtures/provider-states';
import {
  PROJECT_DIRECTORY,
  createSessionFactory,
  type SessionFactory,
} from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import {
  byLabel,
  byText,
  openMenu,
  press,
  query,
  waitFor,
} from '../scenario-play';
import type { Scenario, ScenarioPlay } from '../scenario';
import {
  automationApproval,
  automationJob,
  changeTrigger,
  redCi,
  writable,
} from './fixtures';

type EditorOptions = {
  editing?: boolean;
  deleted?: boolean;
  initial?: Partial<AutomationValues>;
  job?:
    | Partial<ScheduledJob>
    | ((factory: SessionFactory) => Partial<ScheduledJob>);
  missingCapabilities?: Computer['capabilities'];
  noComputers?: boolean;
  offline?: boolean;
  fullAccess?: boolean;
  review?: 'loading' | 'error' | 'empty' | 'selected';
  saveError?: string;
};

const noop = () => undefined;
const pending = () => new Promise<never>(() => undefined);
const lookup = (selector: string) => waitFor(() => query(document, selector));
const reveal =
  (selector: string): ScenarioPlay =>
  async () =>
    (await lookup(selector))?.scrollIntoView({ block: 'center' });
const openSelect =
  (selector: string): ScenarioPlay =>
  async () => {
    const trigger = await lookup(selector);
    trigger?.scrollIntoView({ block: 'center' });
    openMenu(trigger);
  };
const click =
  (label: string): ScenarioPlay =>
  async () => {
    const button = await waitFor(() => byText(document, 'button', label));
    button?.scrollIntoView({ block: 'nearest' });
    press(button);
  };

const editor = (
  id: string,
  name: string,
  options: EditorOptions = {},
  play?: ScenarioPlay,
): Scenario => ({
  id: `AU-${id}`,
  name,
  play,
  width: options.editing ? 'wide' : undefined,
  overlay: !options.editing,
  render: ({ clock }) => {
    const factory = createSessionFactory(clock, 1660);
    const job = automationJob(
      factory,
      typeof options.job === 'function' ? options.job(factory) : options.job,
    );
    const computer = localComputer(
      options.offline ? { status: 'disconnected' } : {},
    );
    computer.capabilities = computer.capabilities.filter(
      capability => !options.missingCapabilities?.includes(capability),
    );
    const profiles = codeReviewSettingsSchema.parse({
      conventions: [],
      profiles:
        options.review === 'selected'
          ? [
              {
                id: factory.id(),
                revision: 1,
                name: 'Checkout reviewer',
                provider: 'Codex',
                model: 'gpt-5.5',
                effort: 'high',
                findingTypes: ['comment', 'suggestion'],
                minimumSeverity: 'minor',
                maxFindings: 10,
                tone: 'neutral',
                language: 'English',
                includeSummary: true,
                createdAt: clock.daysAgo(4),
                updatedAt: clock.daysAgo(1),
              },
            ]
          : [],
    });
    const api = stubApi({
      claudeAutonomy: async input =>
        claudeAutonomySchema.parse({
          fullAccessEnabled: options.fullAccess ?? true,
          rules: [],
          ...(input.action === 'validate-rule'
            ? { validation: { error: null, pattern: input.pattern } }
            : {}),
        }),
      readCodeReviewSettings: async () => {
        if (options.review === 'loading') return pending();
        if (options.review === 'error')
          throw new Error('Reviewer profiles could not be loaded.');
        return profiles;
      },
      listTrackedRepositories: async () => [
        trackedRepositorySchema.parse({
          id: factory.id(),
          repository: 'atlas/atlas-web',
          directory: PROJECT_DIRECTORY,
          addedAt: clock.daysAgo(7),
        }),
      ],
    });
    const providers = buildProviderStates(clock);
    providers.Codex.status?.modes?.push('full-access');
    const initial: AutomationValues = {
      ...automationValues(job),
      ...(options.review
        ? {
            reviewMode: true,
            reviewProfileId: profiles.profiles[0]?.id ?? '',
            checkEnabled: true,
            checkCommand: REVIEW_CHECK_COMMAND,
          }
        : {}),
      ...options.initial,
    };
    return (
      <FixtureEnvironment clock={clock} api={api}>
        <AutomationEditor
          initial={initial}
          job={options.editing && !options.deleted ? job : null}
          editing={options.editing ?? false}
          computers={options.noComputers ? [] : [computer, sshComputer()]}
          statuses={() => providers}
          onRefreshProvider={noop}
          onManageComputers={noop}
          onOpenPermissions={noop}
          onSave={async () => {
            if (options.saveError) throw new Error(options.saveError);
            return job;
          }}
          onRecover={async () => undefined}
          onSaved={noop}
          onClose={noop}
          reviewApi={() => api}
        />
      </FixtureEnvironment>
    );
  },
});

const workflow = {
  name: 'checkout-health',
  specPath: '.agents/tasks/checkout-health.md',
};
const revealLimits = reveal('#automation-timeout');
const enableRules = async () => {
  const button = await waitFor(() =>
    byText(document, 'button', 'Rules and Git'),
  );
  if (button?.getAttribute('aria-expanded') === 'false') press(button);
  await reveal('[aria-label="Git without asking"]')(document.body);
};

export const editorScenarios: Scenario[] = [
  editor(
    '36a',
    'Saving approves this definition',
    { editing: true, job: writable },
    reveal('[data-automation-approval="on-save"]'),
  ),
  editor(
    '36b',
    'Saving also approves a withheld definition',
    {
      editing: true,
      job: factory => ({
        ...writable,
        approval: automationApproval(factory, 'owner', false),
      }),
    },
    reveal('[data-automation-approval="withheld"]'),
  ),
  editor('55', 'Create automation with five field groups'),
  editor('56', 'Edit automation with side panel actions', { editing: true }),
  editor(
    '57',
    'Open starter template picker',
    {},
    openSelect('#ritual-template'),
  ),
  editor('58a', 'Prompt task type'),
  editor('58b', 'Pull request review task type', { review: 'selected' }),
  ...(['loading', 'error', 'empty', 'selected'] as const).map((review, index) =>
    editor(
      `59${String.fromCharCode(97 + index)}`,
      `Reviewer profiles: ${review}`,
      { review },
    ),
  ),
  editor(
    '60',
    'Tracked repository checkout selector',
    { review: 'selected' },
    openSelect('#automation-tracked-repository'),
  ),
  editor('61', 'Workflow automation task', {
    editing: true,
    job: { prompt: '', workflow },
  }),
  editor(
    '62',
    'Browser workflow and task spec',
    { job: { browser: true, workflow } },
    reveal('#automation-browser-spec'),
  ),
  editor(
    '63',
    'Agent task settings JSON',
    {
      initial: {
        agentTask: JSON.stringify(
          { criteria: 'The report names every failing check.' },
          null,
          2,
        ),
      },
    },
    reveal('#automation-agent-task'),
  ),
  editor('64', 'Computer, checkout folder and location hints', {
    editing: true,
  }),
  editor('65', 'Model and high reasoning effort', {}, async () => {
    const trigger = await waitFor(() => byLabel(document, 'Choose model'));
    trigger?.scrollIntoView({ block: 'center' });
    press(trigger);
  }),
  editor('66', 'Permission mode choices', {}, openSelect('#automation-mode')),
  editor(
    '67',
    'Full access is off with Permissions link',
    { fullAccess: false },
    reveal('[data-full-access="off"]'),
  ),
  editor(
    '68',
    'Worktree, in-place and task-managed workspace choices',
    { job: writable },
    openSelect('#automation-workspace'),
  ),
  editor(
    '69',
    'Rules and Git permission settings',
    {
      job: {
        ...writable,
        permissions: {
          pushBranches: true,
          forcePush: true,
          publishExternally: true,
          pushDefaultBranch: false,
          anyGitCommand: false,
        },
      },
    },
    enableRules,
  ),
  editor(
    '70',
    'Command and MCP tool rules',
    {
      job: {
        ...writable,
        rules: [
          { tool: 'Bash', pattern: 'Bash(git status:*)' },
          { tool: 'mcp__docs__read', pattern: 'mcp__docs__read' },
        ],
      },
    },
    enableRules,
  ),
  ...(['skip', 'queue'] as const).map((concurrency, index) =>
    editor(`71${index === 0 ? 'a' : 'b'}`, `Concurrency: ${concurrency}`, {
      job: { ...writable, concurrency },
    }),
  ),
  ...(['interval', 'daily', 'weekly'] as const).map((scheduleKind, index) =>
    editor(
      `72${String.fromCharCode(97 + index)}`,
      `${scheduleKind} schedule preview`,
      {
        initial: { scheduleKind, minutes: '60', weekday: 5, time: '16:30' },
      },
      reveal('#automation-time-zone'),
    ),
  ),
  editor(
    '73',
    'Change check command and ask before starting',
    { job: { changeTrigger } },
    reveal('#automation-check-command'),
  ),
  editor(
    '74',
    'Failing pull request checks trigger',
    { job: redCi },
    reveal('#automation-red-ci'),
  ),
  editor(
    '75',
    'Daily run cap and time limit',
    { job: { changeTrigger, timeoutMinutes: 45 } },
    revealLimits,
  ),
  editor(
    '76',
    'Automation Active switch',
    {},
    reveal('#automation-editor-active'),
  ),
  editor(
    '77',
    'Invalid fields after create attempt',
    {
      initial: { name: '', prompt: '', scheduleKind: 'interval', minutes: '0' },
    },
    click('Create'),
  ),
  editor('78', 'Automation deleted on its computer', {
    editing: true,
    deleted: true,
  }),
  editor('79', 'No computer supports automations', { noComputers: true }),
  editor('80', 'Computer offline while editing', {
    editing: true,
    offline: true,
  }),
  editor('81', 'Older host cannot save change checks', {
    job: { changeTrigger },
    missingCapabilities: ['scheduled-job-change-triggers'],
  }),
  ...(['worktree', 'browser', 'CI trigger'] as const).map((name, index) =>
    editor(
      `82${String.fromCharCode(97 + index)}`,
      `Older host cannot save a ${name} automation`,
      {
        job:
          name === 'worktree'
            ? writable
            : name === 'browser'
              ? { browser: true }
              : redCi,
        missingCapabilities: ['automation-rituals'],
      },
    ),
  ),
  editor('83', 'Full access off blocks saving', {
    editing: true,
    job: { mode: 'full-access' },
    fullAccess: false,
  }),
  editor(
    '84a',
    'Automation changed elsewhere',
    { editing: true, saveError: 'The definition changed elsewhere.' },
    click('Save'),
  ),
  editor(
    '84b',
    'Automation save error',
    { editing: true, saveError: 'The checkout is no longer available.' },
    click('Save'),
  ),
];
