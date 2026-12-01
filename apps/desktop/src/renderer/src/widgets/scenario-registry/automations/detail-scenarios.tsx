import type { ComponentProps } from 'react';
import type { Computer } from '@nesvo/contracts';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import type { Review } from '@/entities/review';
import { AutomationDetail } from '@/widgets/automations/automation-detail';
import { localComputer } from '../fixtures/computers';
import { FixtureEnvironment } from '../fixtures/fixture-environment';
import { stubApi, stubScheduledJobsApi } from '../fixtures/stub-api';
import { buildReview } from '../fixtures/reviews';
import {
  createSessionFactory,
  type SessionFactory,
} from '../fixtures/sessions';
import { byLabel, byText, openMenu, press, waitFor } from '../scenario-play';
import type { Scenario, ScenarioPlay } from '../scenario';
import { AutomationHistory } from './automation-history';
import {
  automationApproval,
  automationJob,
  automationRun,
  changeRequest,
  changeTrigger,
  redCi,
  writable,
} from './fixtures';

type DetailOptions = Partial<
  Pick<
    ComponentProps<typeof AutomationDetail>,
    | 'runsLoading'
    | 'runsError'
    | 'hasMoreRuns'
    | 'error'
    | 'runBlockedReason'
    | 'editBlockedReason'
  >
> & {
  job?:
    | Partial<ScheduledJob>
    | ((factory: SessionFactory) => Partial<ScheduledJob>);
  runs?:
    | Array<Partial<ScheduledJobRun>>
    | ((factory: SessionFactory) => Array<Partial<ScheduledJobRun>>);
  reviewStates?: Review['status'][];
  status?: Computer['status'];
};

const noop = () => undefined;
const pending = () => new Promise<never>(() => undefined);

const openRun: ScenarioPlay = async root =>
  press(await waitFor(() => byLabel(root, 'Open run details')));
const more: ScenarioPlay = async root =>
  openMenu(await waitFor(() => byLabel(root, 'More actions')));

const activeRunMenu: ScenarioPlay = async root => {
  await waitFor(() => byText(root, 'button', 'Stop'));
  await more(root);
};

const detail = (
  id: string,
  name: string,
  options: DetailOptions = {},
  play?: ScenarioPlay,
  overlay?: boolean,
): Scenario => ({
  id: `AU-${id}`,
  name,
  play,
  overlay,
  width: 'panel',
  render: ({ clock }) => {
    const factory = createSessionFactory(clock, 1650);
    const job = automationJob(
      factory,
      typeof options.job === 'function' ? options.job(factory) : options.job,
    );
    const session = factory.session({
      title: job.name,
      scheduledJobId: job.id,
    });
    const reviews = (options.reviewStates ?? []).map(status =>
      buildReview(factory, session, { status }),
    );
    const runFixtures =
      typeof options.runs === 'function' ? options.runs(factory) : options.runs;
    const runs = (runFixtures ?? reviews.map(() => ({}))).map((run, index) =>
      automationRun(factory, job, {
        sessionId: session.id,
        startedAt: clock.hoursAgo(2 + index),
        finishedAt: clock.minutesAgo((2 + index) * 60 - 6),
        reviewId: reviews[index]?.id ?? null,
        ...run,
      }),
    );
    const computer = localComputer({ status: options.status ?? 'connected' });
    const api = stubApi({
      subscribe: () => noop,
      scheduledJobs: stubScheduledJobsApi({
        list: async () => [job],
        listRuns: async (_hostId, _jobId, cursor) => {
          if (options.runsLoading) return pending();
          if (options.runsError) throw new Error(options.runsError);
          return cursor
            ? {
                runs: [
                  automationRun(factory, job, {
                    scheduledFor: clock.daysAgo(2),
                    startedAt: clock.daysAgo(2),
                    finishedAt: clock.minutesAgo(2875),
                  }),
                ],
                nextCursor: null,
              }
            : {
                runs,
                nextCursor: options.hasMoreRuns
                  ? 'earlier-checkout-runs'
                  : null,
              };
        },
      }),
    });
    return (
      <FixtureEnvironment clock={clock} api={api}>
        <AutomationHistory
          job={job}
          computer={computer}
          computers={[computer]}
          error={options.error ?? ''}
          runBlockedReason={options.runBlockedReason ?? ''}
          editBlockedReason={options.editBlockedReason ?? ''}
          reviews={reviews}
          pending={false}
          onRunNow={noop}
          onInbox={noop}
          onSetActive={noop}
          onEdit={noop}
          onClose={noop}
          onDuplicate={noop}
          onDelete={async () => false}
          onStop={noop}
          onApprove={noop}
          onSession={noop}
        />
      </FixtureEnvironment>
    );
  },
});

const full = {
  ...writable,
  mode: 'full-access',
  rules: [],
} satisfies Partial<ScheduledJob>;
const claude = {
  provider: 'claude',
  model: 'sonnet',
  effort: null,
} satisfies Partial<ScheduledJob>;
const workflow = {
  name: 'checkout-health',
  specPath: '.agents/tasks/checkout-health.md',
};
const report =
  'Checkout smoke checks passed on desktop and mobile. The new coupon validation still needs a regression test.';
const active = {
  status: 'running',
  finishedAt: null,
} satisfies Partial<ScheduledJobRun>;
const rules = (factory: SessionFactory) => ({
  ruleUses: [{ tool: 'Bash', pattern: 'Bash(git status:*)', count: 3 }],
  refusals: [
    {
      at: factory.clock.minutesAgo(4),
      tool: 'Bash',
      outcome: 'refused' as const,
      summary: 'git push origin main',
      allowedBy: 'This automation does not allow pushes to the default branch.',
    },
  ],
});

const withRunAccess = (
  id: string,
  name: string,
  play?: ScenarioPlay,
): Scenario => {
  return detail(
    id,
    name,
    { job: writable, runs: factory => [{ ...rules(factory), report }] },
    play,
  );
};

const origins = ['owner', 'profile', 'policy'] as const;
const access = (workspace: ScheduledJob['workspace']) =>
  ({
    ...writable,
    workspace,
    concurrency: 'queue',
    permissions: {
      pushBranches: true,
      forcePush: true,
      pushDefaultBranch: true,
      anyGitCommand: false,
      publishExternally: true,
    },
  }) satisfies Partial<ScheduledJob>;

export const detailScenarios: Scenario[] = [
  detail('21', 'Automation header and next occurrences'),
  detail('22', 'Full access mode warning', { job: full }),
  detail('23', 'Rules-bound edit mode', { job: writable }),
  detail('24a', 'Claude Code read-only mode', { job: claude }),
  detail('24b', 'Codex read-only mode'),
  detail('25', 'Paused automation has no next run', {
    job: { active: false, nextRunAt: null },
  }),
  detail('26', 'Waiting for first change check', { job: { changeTrigger } }),
  ...(['changed', 'unchanged', 'failed'] as const).map((status, index) =>
    detail(`27${String.fromCharCode(97 + index)}`, `Change check: ${status}`, {
      job: ({ clock }) => ({
        changeTrigger,
        lastCheck: {
          status,
          at: clock.minutesAgo(7),
          detail:
            status === 'failed'
              ? 'The repository could not be read.'
              : undefined,
        },
      }),
    }),
  ),
  ...(['changed', 'unchanged'] as const).map((status, index) =>
    detail(`28${index === 0 ? 'a' : 'b'}`, `Pull request checks: ${status}`, {
      job: ({ clock }) => ({
        ...redCi,
        lastCheck: { status, at: clock.minutesAgo(12) },
      }),
    }),
  ),
  detail('29', 'Daily cap and pending start request', {
    job: factory => ({ changeTrigger, pendingStart: changeRequest(factory) }),
  }),
  detail('30a', 'Long prompt preview', {
    job: {
      prompt: [
        'Summarize checkout regressions from the last run.',
        'Include desktop and mobile check results.',
        'List unresolved regressions in priority order.',
        'Report environment details separately.',
      ].join('\n'),
    },
  }),
  detail('30b', 'Workflow name and task spec', {
    job: { workflow, prompt: '' },
  }),
  detail('31a', 'Access summary for full access', { job: full }),
  detail('31b', 'Access summary with rule chips', { job: writable }),
  ...(['worktree', 'repository', 'self-managed'] as const).map(
    (workspace, index) =>
      detail(
        `32${String.fromCharCode(97 + index)}`,
        `Workspace access: ${workspace}`,
        { job: access(workspace) },
      ),
  ),
  detail('32d', 'Every push asks first', { job: writable }),
  detail('33', 'Read-only runs need no approval'),
  ...origins.map((origin, index) =>
    detail(
      `34${String.fromCharCode(97 + index)}`,
      `Approval withheld: ${origin}`,
      {
        job: factory => ({
          ...writable,
          approval: automationApproval(factory, origin, false),
        }),
      },
    ),
  ),
  ...origins.map((origin, index) =>
    detail(`35${String.fromCharCode(97 + index)}`, `Approved by ${origin}`, {
      job: factory => ({
        ...writable,
        approval: automationApproval(factory, origin, true),
      }),
    }),
  ),
  detail('37', 'Automation detail action error', {
    error: 'Could not pause the automation. The host refused the update.',
  }),
  detail('38', 'Run history loading', { runsLoading: true }),
  detail('39', 'Run history empty'),
  detail('40', 'Run history error with retry', {
    runsError: 'The host could not read run history.',
  }),
  detail('41', 'Run duration, review state and session link', {
    reviewStates: ['pending', 'accepted'],
  }),
  ...(
    [
      [
        'Explicit problem detail',
        { status: 'failed', detail: 'The checkout was removed.' },
      ],
      ['Default interrupted explanation', { status: 'interrupted' }],
      ['Default failed explanation', { status: 'failed' }],
    ] as const
  ).map(([name, run], index) =>
    detail(`42${String.fromCharCode(97 + index)}`, name, { runs: [run] }),
  ),
  detail('43', 'Report preview in run history', { runs: [{ report }] }),
  withRunAccess('44', 'Rule counts in the run row'),
  detail('45', 'Older automation runs available', {
    runs: [{}],
    hasMoreRuns: true,
  }),
  detail('46', 'Five result review states', {
    reviewStates: [
      'done',
      'pending',
      'accepted',
      'changes-requested',
      'rejected',
    ],
  }),
  detail('47', 'Active run with Stop', { runs: [active] }),
  detail('48', 'Run detail panel', { runs: [{ report }] }, openRun),
  detail(
    '49a',
    'Report changed since the previous run',
    {
      runs: [
        {
          report,
          changes: {
            summaryChanged: true,
            added: ['Coupon validation'],
            resolved: ['Tax rounding'],
          },
        },
      ],
    },
    openRun,
  ),
  detail(
    '49b',
    'Report unchanged since the previous run',
    {
      runs: [
        { report, changes: { summaryChanged: false, added: [], resolved: [] } },
      ],
    },
    openRun,
  ),
  withRunAccess('50', 'Rules used and refused calls in run detail', openRun),
  detail('51a', 'Active run footer actions', { runs: [active] }, openRun),
  detail('51b', 'Completed run footer actions', { runs: [{}] }, openRun),
  detail('52a', 'Run now and Edit actions'),
  detail('52b', 'Edit profile setting action', {
    job: { profileOwnership: 'managed' },
  }),
  detail(
    '53a',
    'More actions for a profile-owned definition',
    { job: { profileOwnership: 'managed' } },
    more,
    true,
  ),
  detail(
    '53b',
    'More actions during an active run',
    { runs: [active] },
    activeRunMenu,
    true,
  ),
  detail(
    '53c',
    'More actions while offline',
    {
      status: 'disconnected',
      editBlockedReason: 'Reconnect to edit this automation.',
    },
    more,
    true,
  ),
  detail(
    '54',
    'Confirm automation deletion',
    {},
    async root => {
      await more(root);
      press(
        await waitFor(() => byText(document, '[role="menuitem"]', 'Delete')),
      );
    },
    true,
  ),
];
