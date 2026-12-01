import { entityKey } from '@/shared/lib/host-key';
import { AutomationList } from '@/widgets/automations/automation-list';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import {
  localComputer,
  sshComputer,
  REMOTE_HOST_ID,
} from '../fixtures/computers';
import { FixtureEnvironment } from '../fixtures/fixture-environment';
import { createSessionFactory } from '../fixtures/sessions';
import { byLabel, byText, focusVisible, waitFor } from '../scenario-play';
import type { Scenario } from '../scenario';
import { automationJob, automationRun, redCi } from './fixtures';

type Row = {
  job?: Partial<ScheduledJob>;
  run?: Partial<ScheduledJobRun>;
};

type ListOptions = {
  rows?: Row[];
  loading?: boolean;
  createBlockedReason?: string;
  blocked?: string;
  pending?: boolean;
  error?: string;
  notices?: string[];
  highlighted?: boolean;
  offline?: boolean;
  hint?: 'create' | 'run';
  focusRow?: string;
};

const noop = () => undefined;

const list = (
  id: string,
  name: string,
  options: ListOptions = {},
): Scenario => ({
  id: `AU-${id}`,
  name,
  width: 'wide',
  play: options.focusRow
    ? async root =>
        focusVisible(
          await waitFor(() =>
            byLabel(root, `Open automation: ${options.focusRow}`),
          ),
        )
    : options.hint
      ? async root => {
          const trigger = await waitFor(() =>
            options.hint === 'create'
              ? byText(root, 'button', 'New automation')
              : byLabel(root, 'Run Checkout health report now'),
          );
          focusVisible(trigger?.parentElement ?? null);
        }
      : undefined,
  render: ({ clock }) => {
    const factory = createSessionFactory(clock, 1600);
    const rows = (options.rows ?? [{}]).map(({ job, run }) => {
      const fixture = automationJob(factory, job);
      return { job: fixture, run: run && automationRun(factory, fixture, run) };
    });
    const first = rows[0]?.job;
    return (
      <FixtureEnvironment clock={clock}>
        <AutomationList
          jobs={rows.map(row => row.job)}
          computers={[
            localComputer(options.offline ? { status: 'disconnected' } : {}),
            sshComputer(),
          ]}
          latestRun={job => rows.find(row => row.job.id === job.id)?.run}
          loading={options.loading ?? false}
          notices={options.notices ?? []}
          pending={first && options.pending ? { [entityKey(first)]: true } : {}}
          errors={
            first && options.error ? { [entityKey(first)]: options.error } : {}
          }
          createBlockedReason={options.createBlockedReason ?? ''}
          runBlockedReason={() => options.blocked ?? ''}
          highlighted={first && options.highlighted ? [first.id] : []}
          onCreate={noop}
          onOpen={noop}
          onRunNow={noop}
          onSetActive={noop}
        />
      </FixtureEnvironment>
    );
  },
});

const paused = {
  name: 'Dependency digest',
  active: false,
  nextRunAt: null,
};
const statuses = [
  'starting',
  'running',
  'completed',
  'failed',
  'stopped',
  'interrupted',
  'skipped',
  'unavailable',
] as const;
const reasons: Array<[string, Partial<ScheduledJobRun>]> = [
  ['One missed run', { reason: 'missed', missedCount: 1 }],
  ['Several missed runs', { reason: 'missed', missedCount: 4 }],
  ['Previous run still active', { reason: 'overlap' }],
  ['Computer was busy', { reason: 'busy' }],
  [
    'Account limit with reset time',
    { reason: 'limit', resetAt: '2026-11-30T16:30:00.000Z' },
  ],
  ['Account limit', { reason: 'limit' }],
  ['Folder unavailable', { reason: 'folder' }],
  ['Model or effort unavailable', { reason: 'catalog' }],
  ['Time limit reached', { reason: 'timeout', status: 'stopped' }],
  ['Nesvo closed during the run', { reason: 'restart', status: 'interrupted' }],
];
const suffix = (index: number) => String.fromCharCode(97 + index);

export const listScenarios: Scenario[] = [
  list('01', 'Active and paused automations', {
    rows: [{ run: {} }, { job: paused, run: { status: 'failed' } }],
  }),
  list('02', 'No automations in the list header', { rows: [] }),
  list('03', 'Automation list loading skeleton', { rows: [], loading: true }),
  list('04', 'No automations yet', { rows: [] }),
  list('05', 'New automation needs a capable computer', {
    rows: [],
    createBlockedReason: 'Connect a computer that supports automations.',
    hint: 'create',
  }),
  list('06', 'Paused automation row', { rows: [{ job: paused }] }),
  list('07', 'Active automation with next run'),
  list('08', 'Automation has no runs yet'),
  ...statuses.map((status, index) =>
    list(`09${suffix(index)}`, `Last run: ${status}`, {
      rows: [
        {
          run: {
            status,
            ...(status === 'starting' || status === 'running'
              ? { finishedAt: null }
              : {}),
          },
        },
      ],
    }),
  ),
  ...reasons.map(([name, run], index) =>
    list(`10${suffix(index)}`, name, {
      rows: [{ run: { status: 'skipped', ...run } }],
    }),
  ),
  list('11', 'Managed and withheld setup profile automations', {
    rows: [
      { job: { profileOwnership: 'managed' } },
      { job: { ...paused, profileOwnership: 'withheld' } },
    ],
  }),
  list('12', 'Automation added by the assistant', {
    rows: [{ job: paused }],
    highlighted: true,
    focusRow: paused.name,
  }),
  list('13', 'Automation row action pending', {
    pending: true,
    focusRow: 'Checkout health report',
  }),
  list('14', 'Automation row action failed', {
    error: 'Could not start the run. The checkout is unavailable.',
  }),
  list('15', 'Run now blocked while offline', {
    offline: true,
    blocked: 'Studio Mac is offline. Reconnect to continue.',
    hint: 'run',
  }),
  list('16', 'Run now blocked for a CI trigger', {
    rows: [{ job: redCi }],
    blocked: 'Starts when a tracked pull request has failing checks.',
    hint: 'run',
  }),
  list('17', 'Run now blocked while the automation is running', {
    rows: [{ run: { status: 'running', finishedAt: null } }],
    blocked: 'Checkout health report is running.',
    hint: 'run',
  }),
  list('18a', 'Pause action on an active row', {
    rows: [{}, { job: paused }],
    focusRow: 'Checkout health report',
  }),
  list('18b', 'Resume action on a paused row', {
    rows: [{}, { job: paused }],
    focusRow: paused.name,
  }),
  list('19', 'Automation list notices', {
    notices: [
      'The host on build-vps could not load its automation definitions.',
    ],
  }),
  list('20', 'Schedule, computer, folder and model chips', {
    rows: [{}, { job: { ...paused, directory: '', hostId: REMOTE_HOST_ID } }],
  }),
  list('85', 'Older host and automation load notices', {
    notices: [
      'build-vps runs an older Nesvo host. Update it to use automations there.',
      'Could not load automations from Studio Mac.',
    ],
  }),
];
