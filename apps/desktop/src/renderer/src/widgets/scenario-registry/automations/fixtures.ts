import {
  desktopScheduledJobSchema,
  desktopScheduledJobRunSchema,
  type DesktopScheduledJob,
  type DesktopScheduledJobRun,
} from '@nesvo/contracts';
import { FIXTURE_HASH } from '../fixtures/fixture-id';
import { PROJECT_DIRECTORY, type SessionFactory } from '../fixtures/sessions';

export const automationJob = (
  { id, clock }: SessionFactory,
  overrides: Partial<DesktopScheduledJob> = {},
): DesktopScheduledJob =>
  desktopScheduledJobSchema.parse({
    id: id(),
    revision: 1,
    name: 'Checkout health report',
    prompt: 'Summarize checkout regressions and report any failing checks.',
    directory: PROJECT_DIRECTORY,
    provider: 'codex',
    model: 'gpt-5.5',
    effort: 'high',
    schedule: { kind: 'daily', time: '16:30' },
    timeZone: 'Europe/Warsaw',
    active: true,
    nextRunAt: clock.minutesAhead(30),
    createdAt: clock.daysAgo(10),
    updatedAt: clock.daysAgo(1),
    hostId: 'local',
    ...overrides,
  });

export const automationRun = (
  { id, clock }: SessionFactory,
  job: DesktopScheduledJob,
  overrides: Partial<DesktopScheduledJobRun> = {},
): DesktopScheduledJobRun =>
  desktopScheduledJobRunSchema.parse({
    id: id(),
    scheduledJobId: job.id,
    hostId: job.hostId,
    scheduledFor: clock.hoursAgo(2),
    trigger: 'schedule',
    status: 'completed',
    reason: null,
    missedCount: 0,
    sessionId: id(),
    runId: id(),
    reviewId: null,
    resetAt: null,
    startedAt: clock.hoursAgo(2),
    finishedAt: clock.minutesAgo(114),
    ...overrides,
  });

export const changeTrigger = {
  argv: ['git', 'status', '--short'] as [string, ...string[]],
  dailyRunCap: 4,
  askFirst: true,
};

export const changeRequest = ({ clock, id }: SessionFactory) => ({
  id: id(),
  at: clock.minutesAgo(4),
  scheduledFor: clock.minutesAgo(5),
  missedCount: 0,
});

export const automationNotice = ({ clock, id }: SessionFactory) => ({
  id: id(),
  at: clock.minutesAgo(8),
  message: 'The checkout moved. Choose its new location before the next run.',
});

export const automationApproval = (
  { clock }: SessionFactory,
  origin: 'owner' | 'profile' | 'policy',
  approved: boolean,
): NonNullable<DesktopScheduledJob['approval']> => ({
  state: approved ? 'approved' : 'withheld',
  hash: FIXTURE_HASH,
  approvedHash: approved ? FIXTURE_HASH : null,
  approvedAt: approved ? clock.daysAgo(1) : null,
  approvedBy: approved ? origin : null,
  reason: approved
    ? undefined
    : {
        owner: 'The new edit rules need your approval.',
        profile: 'Review the permissions imported from your setup profile.',
        policy: 'Your autonomy setting asks you to review new permissions.',
      }[origin],
});

export const writable = {
  mode: 'supervised',
  workspace: 'worktree',
  rules: [{ tool: 'Bash', pattern: 'Bash(git status:*)' }],
} satisfies Partial<DesktopScheduledJob>;

export const redCi = {
  ...writable,
  redCi: { dailyRunCap: 4 },
} satisfies Partial<DesktopScheduledJob>;
