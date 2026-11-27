import { setTimeout as delay } from 'node:timers/promises';
import { hostDiagnostic } from '../log-redaction';
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  ScheduleError,
  collapseMissed,
  nextOccurrence,
  scheduledJobSchema,
  type DecideScheduledJobStartInput,
  type DeleteScheduledJobInput,
  type DesktopEvent,
  type HostRequest,
  type ListScheduledJobRunsInput,
  type ResolveScheduledJobInput,
  type RunScheduledJobNowInput,
  type ScheduledJob,
  type ScheduledJobApproval,
  type ScheduledJobDefinition,
  type ScheduledJobRun,
  type ScheduledJobRunPage,
  type SetScheduledJobActiveInput,
} from '@nesvo/contracts';
import { SessionError, type SessionService } from '../sessions/service';
import { checkForChange } from './check';
import { runProfileAutomationCommand, type ProfileAutomations } from './profile';
import type { RedCiHead, RedCiPoll } from './red-ci';
import { automationReport } from './reports';
import {
  publicRun,
  type ScheduledJobStore,
  type StoredApproval,
  type StoredRun,
} from './store';
import {
  automationAuthorityHash,
  normalizeAutomationRules,
  requiresAutomationApproval,
  type AutomationGrant,
  type AutomationJobs,
} from './authority';
import {
  resolveAutomationDecision,
  type AutomationDecisionResolver,
} from './decisions';

export const MAX_SCHEDULED_JOBS_PER_HOST = 20;
export const OPERATOR_IDLE_MS = 10 * 60_000;
export const MISSED_GRACE_MS = 2 * 60_000;
export const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;
const RETRY_DELAY_MS = 60_000;
const DEFAULT_RUN_PAGE = 20;
const QUEUE_POLL_MS = 1_000;
const MINUTE_MS = 60_000;
export const FULL_ACCESS_SETTING =
  'Settings › Permissions › Allow Full access mode';

const AUTHORITY_DEFAULTS = {
  workspace: 'worktree',
  rules: [],
  permissions: {
    pushBranches: false,
    forcePush: false,
    pushDefaultBranch: false,
    anyGitCommand: false,
  },
  concurrency: 'skip',
} satisfies Pick<
  ScheduledJobDefinition,
  'workspace' | 'rules' | 'permissions' | 'concurrency'
>;

export type AutomationSaveSource = 'owner' | 'assistant' | 'profile' | 'policy';

export type AutomationAuthorityPort = {
  workLaptopMode?: boolean;
  resourceHold?: (job: ScheduledJob, directory: string | null, signal: AbortSignal) => Promise<string | null>;
  reportResourceWait?: (key: string, title: string, detail: string) => void;
  modeRefusal: (
    definition: Pick<ScheduledJobDefinition, 'provider' | 'mode' | 'permissions'>,
  ) => string | null;
  epoch: () => string | null;
  decide?: AutomationDecisionResolver;
  approveDefinition?: (
    job: ScheduledJob,
    runId: string,
    hash: string,
    approve: () => void,
  ) => Promise<void>;
};

type SaveScheduledJobRequest = Extract<
  HostRequest,
  { method: 'save-scheduled-job' }
>['input'];

type ScheduledRunOutcome = Pick<
  ScheduledJobRun,
  'status' | 'reason' | 'missedCount'
>;

export type ScheduledJobLaunch = {
  scheduledJob: ScheduledJob;
  run: ScheduledJobRun;
  operatorStarted?: boolean;
  previousReport?: string;
  ciHead?: RedCiHead;
  workflowIdentity?: string;
};

export type ScheduledJobRunLink = Pick<ScheduledJobRun, 'sessionId' | 'runId'> &
  Partial<Pick<ScheduledJobRun, 'workflowRunId'>>;

export type ScheduledJobRunOutcome = Pick<
  ScheduledJobRun,
  'status' | 'reason' | 'reviewId' | 'resetAt'
> &
  Pick<ScheduledJobRun, 'report' | 'detail'>;

export type ScheduledJobRunProgress = {
  admitBy?: number;
  waiting?: (detail: string | null) => void;
  started: (link: ScheduledJobRunLink) => void;
  finished: (outcome: ScheduledJobRunOutcome) => void;
};

export type ScheduledJobLauncher = {
  launch: (
    launch: ScheduledJobLaunch,
    progress: ScheduledJobRunProgress,
  ) => Promise<void>;
  close?: () => void;
};

export type SchedulerClock = {
  now: () => Date;
  setTimer: (callback: () => void, delayMs: number) => unknown;
  clearTimer: (timer: unknown) => void;
};

export type SessionAvailability = Pick<SessionService, 'isIdleFor'>;

export const systemClock: SchedulerClock = {
  now: () => new Date(),
  setTimer: (callback, delayMs) => setTimeout(callback, delayMs),
  clearTimer: timer => clearTimeout(timer as ReturnType<typeof setTimeout>),
};

export class ScheduledJobLaunchError extends Error {
  constructor(
    readonly reason: Extract<
      ScheduledJobRun['reason'],
      'folder' | 'catalog' | 'approval' | 'access' | 'skill'
    >,
    message: string,
  ) {
    super(message);
  }
}

export class ScheduledJobLimitError extends Error {
  constructor(readonly resetAt: string) {
    super('The provider account limit is reached.');
  }
}

export class ScheduledJobError extends Error {
  constructor(
    readonly code: 'busy' | 'not-found' | 'invalid-request' | 'unavailable',
    message: string,
  ) {
    super(message);
  }
}

const staleRevision = () =>
  new ScheduledJobError(
    'invalid-request',
    'This automation changed elsewhere. Refresh and try again.',
  );

export class ScheduledJobService {
  private timer: unknown;
  private closed = false;
  private readonly launches = new Set<Promise<void>>();
  private readonly checks = new Map<string, AbortController>();
  private readonly controller = new AbortController();

  constructor(
    private readonly store: ScheduledJobStore,
    private readonly sessions: SessionAvailability,
    private readonly launcher: ScheduledJobLauncher,
    private readonly emit: (event: DesktopEvent) => void,
    private readonly clock: SchedulerClock = systemClock,
    private readonly redCi: Pick<RedCiPoll, 'next'> | null = null,
    readonly profile?: ProfileAutomations,
    private readonly authority: AutomationAuthorityPort | null = null,
  ) {}

  private get decision(): AutomationDecisionResolver {
    return this.authority?.decide ?? resolveAutomationDecision;
  }

  readonly access: AutomationJobs = {
    job: id => {
      const job = this.store.get(id);
      return job && this.approvalOf(job)?.state !== 'withheld'
        ? job
        : undefined;
    },
    allow: (id, grant, by) => this.allow(id, grant, by),
    note: (runId, patch) => {
      const run = this.store.run(runId);
      if (!run) return;
      const noted: StoredRun = { ...run, ...patch };
      this.store.updateRun(noted);
      this.emitRun(noted);
    },
  };

  approvalOf(job: ScheduledJob): ScheduledJobApproval | undefined {
    if (!requiresAutomationApproval(job)) return undefined;
    const hash = automationAuthorityHash(job);
    const stored = this.store.approval(job.id);
    const base = {
      hash,
      approvedHash: stored?.hash ?? null,
      approvedAt: stored?.at ?? null,
      approvedBy: stored?.by ?? null,
    };
    const epoch = this.authority?.epoch() ?? null;
    if (stored?.hash !== hash)
      return {
        ...base,
        state: 'withheld',
        reason: stored
          ? 'The definition changed outside the desktop editor after it was approved.'
          : 'This definition was saved outside the desktop editor and is not approved yet.',
      };
    if (job.mode === 'full-access' && (!epoch || stored.epoch !== epoch))
      return {
        ...base,
        state: 'withheld',
        reason: epoch
          ? 'Full access was turned off on this computer after this approval. Approve the automation again.'
          : `Full access is off on this computer. Turn on ${FULL_ACCESS_SETTING}.`,
      };
    return { ...base, state: 'approved' };
  }

  private approvalRecord(
    job: ScheduledJobDefinition,
    by: 'owner' | 'profile' | 'policy',
    at: string,
  ): StoredApproval {
    return {
      hash: automationAuthorityHash(job),
      at,
      by,
      epoch:
        job.mode === 'full-access' ? (this.authority?.epoch() ?? null) : null,
    };
  }

  private requireMode(
    definition: Pick<
      ScheduledJobDefinition,
      'provider' | 'mode' | 'permissions'
    >,
  ): void {
    const refusal = this.authority?.modeRefusal(definition);
    if (refusal) throw new ScheduledJobError('invalid-request', refusal);
  }

  approve(
    input: Extract<ResolveScheduledJobInput, { action: 'approve' }>,
    by: 'owner' | 'policy' = 'owner',
  ): ScheduledJob {
    const current = this.current(
      this.store.get(input.id),
      input.expectedRevision,
    );
    if (automationAuthorityHash(current) !== input.hash)
      throw new ScheduledJobError(
        'invalid-request',
        'This automation changed. Review the current definition before approving it.',
      );
    this.requireMode(current);
    const at = this.clock.now().toISOString();
    const job = this.reviseJob(current, at, {});
    this.store.transact(() => {
      if (!this.store.replace(job, current.revision)) throw staleRevision();
      this.store.saveApproval(job.id, this.approvalRecord(job, by, at));
    });
    this.emitJob(job);
    return this.visible(job);
  }

  acknowledgeNotice(
    input: Extract<ResolveScheduledJobInput, { action: 'acknowledge-notice' }>,
  ): ScheduledJob {
    const current = this.store.get(input.id);
    if (!current)
      throw new ScheduledJobError('not-found', 'Automation not found.');
    if (current.notice?.id !== input.noticeId) return this.visible(current);
    const job = this.reviseJob(current, this.clock.now().toISOString(), {});
    delete job.notice;
    if (!this.store.replace(job, current.revision)) throw staleRevision();
    this.emitJob(job);
    return this.visible(job);
  }

  resolve(input: ResolveScheduledJobInput): ScheduledJob {
    return input.action === 'approve'
      ? this.approve(input)
      : this.acknowledgeNotice(input);
  }

  allow(
    id: string,
    grant: AutomationGrant,
    by: 'owner' | 'policy',
  ): ScheduledJob {
    const current = this.store.get(id);
    if (!current)
      throw new ScheduledJobError('not-found', 'Automation not found.');
    if (this.approvalOf(current)?.state === 'withheld')
      throw new ScheduledJobError(
        'invalid-request',
        'Approve this automation before adding to its rules.',
      );
    const settings = new Set(grant.settings);
    if (settings.has('forcePush') || settings.has('pushDefaultBranch'))
      settings.add('pushBranches');
    const rule = grant.rule;
    const known =
      !rule ||
      current.rules.some(
        item =>
          item.tool === rule.tool &&
          item.pattern === rule.pattern &&
          item.binding === rule.binding,
      );
    const at = this.clock.now().toISOString();
    const parsed = scheduledJobSchema.safeParse({
      ...current,
      rules: known || !rule ? current.rules : [...current.rules, rule],
      permissions: {
        ...current.permissions,
        ...Object.fromEntries([...settings].map(name => [name, true])),
      },
      revision: current.revision + 1,
      updatedAt: at,
    });
    if (!parsed.success)
      throw new ScheduledJobError(
        'invalid-request',
        parsed.error.issues[0]!.message,
      );
    const job = parsed.data;
    this.requireMode(job);
    this.store.transact(() => {
      if (!this.store.replace(job, current.revision)) throw staleRevision();
      this.store.saveApproval(job.id, this.approvalRecord(job, by, at));
    });
    this.emitJob(job);
    return this.visible(job);
  }

  start(): void {
    this.profile?.reconcile();
    const now = this.clock.now();
    for (const job of this.store.list()) {
      if (!this.profile?.binding(job.id) || !job.active) continue;
      const updated = this.reviseJob(job, now.toISOString(), {
        nextRunAt: this.firstRun(job, now),
      });
      delete updated.pendingStart;
      this.store.replace(updated, job.revision);
    }
    this.fire();
  }

  async close(): Promise<void> {
    this.closed = true;
    this.disarm();
    this.controller.abort();
    for (const check of this.checks.values()) check.abort();
    this.launcher.close?.();
    await Promise.all(this.launches);
  }

  list(): ScheduledJob[] {
    return this.store.list().map(job => this.visible(job));
  }

  save(
    input: SaveScheduledJobRequest,
    source: AutomationSaveSource = 'owner',
  ): ScheduledJob {
    const { id, expectedRevision, ...given } = input;
    const definition = { ...AUTHORITY_DEFAULTS, ...given };
    if (source !== 'profile') this.assertManual(id);
    const normalized = normalizeAutomationRules(definition.rules);
    if ('reason' in normalized)
      throw new ScheduledJobError(
        'invalid-request',
        `Rule ${normalized.index + 1}: ${normalized.reason}`,
      );
    definition.rules = normalized.rules;
    this.requireMode(definition);
    const current = this.store.get(id);
    if (expectedRevision === null) {
      if (current)
        throw new ScheduledJobError(
          'invalid-request',
          'This automation already exists. Refresh and try again.',
        );
      if (this.store.count() >= MAX_SCHEDULED_JOBS_PER_HOST)
        throw new ScheduledJobError(
          'invalid-request',
          `This host already has ${MAX_SCHEDULED_JOBS_PER_HOST} automations. Delete one before adding another.`,
        );
    } else this.current(current, expectedRevision);
    const now = this.clock.now();
    const reschedule =
      !current?.active ||
      !current.nextRunAt ||
      current.timeZone !== definition.timeZone ||
      !isDeepStrictEqual(current.schedule, definition.schedule);
    const resetCheck =
      current?.directory !== definition.directory ||
      !!current?.redCi !== !!definition.redCi ||
      !isDeepStrictEqual(
        current.changeTrigger?.argv,
        definition.changeTrigger?.argv,
      );
    const job: ScheduledJob = {
      ...definition,
      ...(!resetCheck && current?.lastCheck
        ? { lastCheck: current.lastCheck }
        : {}),
      id,
      revision: (current?.revision ?? 0) + 1,
      nextRunAt: definition.active
        ? reschedule
          ? this.firstRun(definition, now)
          : (current?.nextRunAt ?? null)
        : null,
      createdAt: current?.createdAt ?? now.toISOString(),
      updatedAt: now.toISOString(),
    };
    if (!job.changeTrigger) delete job.changeTrigger;
    if (!job.pullRequestReview) delete job.pullRequestReview;
    if (current?.notice) job.notice = current.notice;
    this.write(
      job,
      expectedRevision,
      resetCheck,
      source === 'assistant'
        ? undefined
        : this.approvalRecord(job, source, now.toISOString()),
    );
    return this.visible(job);
  }

  setActive(input: SetScheduledJobActiveInput): ScheduledJob {
    const current = this.current(
      this.store.get(input.id),
      input.expectedRevision,
    );
    if (input.active) this.assertProfileReady(current.id);
    if (current.active === input.active && (!input.active || current.nextRunAt))
      return this.visible(current);
    const now = this.clock.now();
    const job: ScheduledJob = {
      ...current,
      active: input.active,
      revision: current.revision + 1,
      nextRunAt: input.active ? this.firstRun(current, now) : null,
      updatedAt: now.toISOString(),
    };
    delete job.pendingStart;
    const parsed = scheduledJobSchema.safeParse(job);
    if (!parsed.success)
      throw new ScheduledJobError(
        'invalid-request',
        parsed.error.issues[0]!.message,
      );
    this.write(job, input.expectedRevision);
    return this.visible(job);
  }

  delete(input: DeleteScheduledJobInput): void {
    this.assertManual(input.id);
    const current = this.current(
      this.store.get(input.id),
      input.expectedRevision,
    );
    if (this.store.hasActiveRun(current.id))
      throw new ScheduledJobError(
        'busy',
        'Wait for the current run of this automation to finish.',
      );
    this.store.transact(() => {
      if (!this.store.delete(current.id, input.expectedRevision))
        throw staleRevision();
      this.store.saveApproval(current.id, null);
    });
    this.store.committed(() => {
      this.checks.get(current.id)?.abort();
      this.emit({
        type: 'scheduled-job-removed',
        scheduledJobId: current.id,
        revision: current.revision + 1,
      });
      this.arm();
    });
  }

  listRuns(input: ListScheduledJobRunsInput): ScheduledJobRunPage {
    if (!this.store.get(input.scheduledJobId))
      throw new ScheduledJobError('not-found', 'Automation not found.');
    const page = this.store.listRuns(
      input.scheduledJobId,
      input.cursor ?? null,
      input.limit ?? DEFAULT_RUN_PAGE,
    );
    if (!page)
      throw new ScheduledJobError(
        'invalid-request',
        'This page of runs is no longer available. Refresh the history.',
      );
    return page;
  }

  runNow(input: RunScheduledJobNowInput): ScheduledJobRun {
    const recorded = this.store.runByRequest(input.requestId);
    if (recorded) {
      if (recorded.scheduledJobId !== input.id)
        throw new ScheduledJobError(
          'invalid-request',
          'This request ID is already in use.',
        );
      return publicRun(recorded);
    }
    const job = this.store.get(input.id);
    if (!job) throw new ScheduledJobError('not-found', 'Automation not found.');
    this.assertProfileReady(job.id);
    if (job.redCi)
      throw new ScheduledJobError(
        'invalid-request',
        'This automation starts when a tracked pull request has failing checks.',
      );
    if (this.closed || (this.store.hasActiveRun(job.id) && !this.queues(job)))
      throw new ScheduledJobError(
        'busy',
        'This automation is already running. Try again when it has finished, or choose Wait for the previous run in the automation.',
      );
    const at = this.clock.now().toISOString();
    this.requireAvailableStart(job, at);
    const run: StoredRun = {
      id: randomUUID(),
      scheduledJobId: job.id,
      scheduledFor: null,
      trigger: 'manual',
      status: 'starting',
      reason: null,
      missedCount: 0,
      sessionId: null,
      runId: null,
      workflowRunId: null,
      reviewId: null,
      resetAt: null,
      startedAt: at,
      finishedAt: null,
      requestId: input.requestId,
      recordedAt: at,
    };
    this.store.transact(() => this.recordRun(job, run));
    this.emitRun(run);
    this.launch(job, run);
    return publicRun(run);
  }

  decideStart(input: DecideScheduledJobStartInput): ScheduledJob {
    const job = this.store.get(input.id);
    if (!job) throw new ScheduledJobError('not-found', 'Automation not found.');
    const pending = job.pendingStart;
    if (this.closed || !job.active || pending?.id !== input.pendingId)
      throw new ScheduledJobError(
        'invalid-request',
        'This start request is no longer pending.',
      );
    const at = this.clock.now().toISOString();
    const start = input.decision === 'start';
    if (start) {
      this.assertProfileReady(job.id);
      if (this.store.hasActiveRun(job.id) && !this.queues(job))
        throw new ScheduledJobError(
          'busy',
          'This automation is already running. Try again when it has finished.',
        );
      this.requireAvailableStart(job, at);
    }
    const run = this.scheduledRun(
      job,
      pending.scheduledFor,
      at,
      {
        missedCount: pending.missedCount,
        status: start ? 'starting' : 'skipped',
        reason: null,
      },
      pending.id,
    );
    const updated = this.reviseJob(job, at, {});
    delete updated.pendingStart;
    this.store.transact(() => {
      if (!this.store.replace(updated, job.revision)) throw staleRevision();
      if (!this.recordRun(job, run))
        throw new ScheduledJobError(
          'invalid-request',
          'This start request was already decided.',
        );
    });
    this.emitJob(updated);
    this.emitRun(run);
    if (start) this.launch(updated, run, true);
    return this.visible(updated);
  }

  tick(now = this.clock.now()): void {
    if (this.closed) return;
    let failure: unknown;
    for (const job of this.store.due(now)) {
      if (this.checks.has(job.id)) continue;
      try {
        this.decide(job, now);
      } catch (error) {
        if (error instanceof ScheduleError) this.suspend(job, now);
        else failure ??= error;
      }
    }
    if (failure) throw failure;
    this.arm();
  }

  private decide(job: ScheduledJob, now: Date): void {
    const missed = collapseMissed(
      job.schedule,
      new Date(job.nextRunAt!),
      now,
      job.timeZone,
    );
    const at = now.toISOString();
    const scheduledFor = missed.scheduledFor.toISOString();
    const advanced = this.reviseJob(job, at, {
      nextRunAt: missed.nextRunAt.toISOString(),
    });
    if (job.changeTrigger || job.redCi) {
      if (!this.store.replace(advanced, job.revision)) return;
      this.emitJob(advanced);
      if (job.redCi) this.pollCi(advanced, scheduledFor, missed.skipped);
      else this.check(advanced, scheduledFor, missed.skipped);
      return;
    }
    const run = this.scheduledRun(
      job,
      scheduledFor,
      at,
      this.outcome(job, now, missed.scheduledFor, missed.skipped),
    );
    if (run.reason === 'overlap')
      advanced.notice = {
        id: randomUUID(),
        at,
        message:
          'A scheduled run was skipped because the previous run was still working. Choose Wait for the previous run in the automation to queue runs instead.',
      };
    if (run.status === 'starting' && this.profile?.askFirst(job.id)) {
      advanced.pendingStart ??= {
        id: randomUUID(),
        at,
        scheduledFor,
        missedCount: missed.skipped,
      };
      if (this.store.replace(advanced, job.revision)) this.emitJob(advanced);
      return;
    }
    const claimed = this.store.transact(() => {
      if (!this.store.replace(advanced, job.revision)) return undefined;
      return this.recordRun(job, run);
    });
    if (claimed === undefined) return;
    this.emitJob(advanced);
    if (!claimed) return;
    this.emitRun(run);
    if (run.status === 'starting') this.launch(advanced, run);
  }

  private check(
    job: ScheduledJob,
    scheduledFor: string,
    missedCount: number,
  ): void {
    const controller = new AbortController();
    this.checks.set(job.id, controller);
    const checking = this.checkCommand(job, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        const current = this.store.get(job.id);
        if (current?.active && current.changeTrigger)
          this.finishCheck(current, scheduledFor, missedCount, result);
      })
      .catch(() => hostDiagnostic('An automation check could not be recorded.'))
      .finally(() => {
        this.checks.delete(job.id);
        this.launches.delete(checking);
        this.arm();
      });
    this.launches.add(checking);
  }

  private async checkCommand(job: ScheduledJob, signal: AbortSignal) {
    if (!this.profile?.binding(job.id)) return checkForChange(job, signal);
    try {
      const reviewed = await this.profile.verify(job, signal);
      if (!reviewed?.check)
        return { failure: 'The check needs a current profile approval.' };
      const result = await runProfileAutomationCommand(reviewed.check, signal);
      if (result.code !== 0 || result.timedOut || result.outputTruncated)
        return {
          failure: 'The reviewed check could not complete within its limits.',
        };
      const normalized = result.stdout.replace(/\r\n?/g, '\n').trimEnd();
      return { hash: createHash('sha256').update(normalized).digest('hex') };
    } catch {
      return {
        failure: 'Review the current profile check and its verified inputs.',
      };
    }
  }

  private pollCi(
    job: ScheduledJob,
    scheduledFor: string,
    missedCount: number,
  ): void {
    const controller = new AbortController();
    this.checks.set(job.id, controller);
    const signal = controller.signal;
    const checking = Promise.resolve()
      .then(async () => {
        if (!this.redCi)
          throw new Error('Pull request checks are unavailable on this host.');
        const head = await this.redCi.next(
          key => this.store.hasCiHead(job.id, key),
          AbortSignal.any([signal, AbortSignal.timeout(90_000)]),
        );
        if (!signal.aborted)
          this.finishCiPoll(job, scheduledFor, missedCount, head);
      })
      .catch(() => {
        const current = this.store.get(job.id);
        if (signal.aborted || current?.revision !== job.revision) return;
        const at = this.clock.now().toISOString();
        const updated = this.reviseJob(current, at, {
          lastCheck: {
            at,
            status: 'failed',
            detail: 'Could not read pull request checks.',
          },
        });
        if (this.store.replace(updated, current.revision))
          this.emitJob(updated);
      })
      .finally(() => {
        this.checks.delete(job.id);
        this.launches.delete(checking);
        this.arm();
      });
    this.launches.add(checking);
  }

  private finishCiPoll(
    job: ScheduledJob,
    scheduledFor: string,
    missedCount: number,
    head?: RedCiHead,
  ) {
    const now = this.clock.now();
    const at = now.toISOString();
    const outcome = this.availableOutcome(job, now, missedCount);
    const capped = this.capReached(job, at);
    const run =
      head && !capped && outcome.status === 'starting'
        ? this.scheduledRun(job, scheduledFor, at, outcome)
        : undefined;
    const updated = this.reviseJob(job, at, {
      lastCheck: {
        at,
        status: head ? 'changed' : 'unchanged',
        detail: capped
          ? 'Daily run cap reached.'
          : head && !run
            ? 'A failing head is waiting for host availability.'
            : undefined,
      },
    });
    const accepted = this.store.transact(() => {
      if (!this.store.replace(updated, job.revision)) return false;
      if (run && head && !this.recordRun(job, run)) return false;
      if (run && head) this.store.recordCiHead(job.id, head.key);
      return true;
    });
    if (!accepted) return;
    this.emitJob(updated);
    if (run && head) {
      this.emitRun(run);
      this.launch(updated, run, false, head);
    }
  }

  private finishCheck(
    job: ScheduledJob,
    scheduledFor: string,
    missedCount: number,
    result: Awaited<ReturnType<typeof checkForChange>>,
  ): void {
    const now = this.clock.now();
    const at = now.toISOString();
    const previous = this.store.checkHash(job.id);
    const hash = 'hash' in result ? result.hash : null;
    const changed = previous !== null && hash !== null && hash !== previous;
    const lastCheck: NonNullable<ScheduledJob['lastCheck']> = {
      at,
      status:
        'failure' in result ? 'failed' : changed ? 'changed' : 'unchanged',
    };
    let pendingStart = job.pendingStart;
    let run: StoredRun | undefined;
    if ('failure' in result) lastCheck.detail = result.failure;
    else if (previous === null) lastCheck.detail = 'Baseline saved.';
    else if (changed && this.capReached(job, at))
      lastCheck.detail = 'Daily run cap reached.';
    else if (changed && job.changeTrigger?.askFirst)
      pendingStart ??= { id: randomUUID(), at, scheduledFor, missedCount };
    else if (changed)
      run = this.scheduledRun(
        job,
        scheduledFor,
        at,
        this.availableOutcome(job, now, missedCount),
      );

    const updated = this.reviseJob(job, at, {
      lastCheck,
      ...(pendingStart ? { pendingStart } : {}),
    });
    const recorded = this.store.transact(() => {
      if (!this.store.replace(updated, job.revision)) return false;
      if (hash !== null) this.store.saveCheckHash(job.id, hash);
      return run ? this.recordRun(job, run) : true;
    });
    if (!recorded) return;
    this.emitJob(updated);
    if (run) {
      this.emitRun(run);
      if (run.status === 'starting') this.launch(updated, run);
    }
  }

  private reviseJob(
    job: ScheduledJob,
    at: string,
    patch: Partial<
      Pick<ScheduledJob, 'lastCheck' | 'pendingStart' | 'nextRunAt'>
    >,
  ): ScheduledJob {
    return { ...job, ...patch, revision: job.revision + 1, updatedAt: at };
  }

  private recordRun(job: ScheduledJob, run: StoredRun): boolean {
    if (!this.store.insertRun(run)) return false;
    if (run.status === 'starting')
      this.store.countStart(
        run.scheduledJobId,
        this.localDay(job, run.recordedAt),
      );
    this.store.prune(run.scheduledJobId);
    return true;
  }

  private capReached(job: ScheduledJob, at: string): boolean {
    const cap =
      this.profile?.dailyCap(job.id) ??
      job.redCi?.dailyRunCap ??
      job.changeTrigger?.dailyRunCap;
    return (
      cap !== undefined &&
      this.store.startsOn(job.id, this.localDay(job, at)) >= cap
    );
  }

  private localDay(job: ScheduledJob, at: string): string {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: job.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(at));
    return ['year', 'month', 'day']
      .map(type => parts.find(part => part.type === type)!.value)
      .join('-');
  }

  private requireAvailableStart(job: ScheduledJob, at: string): void {
    if (this.capReached(job, at))
      throw new ScheduledJobError(
        'invalid-request',
        'This automation has reached its daily run cap. The cap resets at midnight in its time zone.',
      );
  }

  private scheduledRun(
    job: ScheduledJob,
    scheduledFor: string,
    at: string,
    outcome: ScheduledRunOutcome,
    id: string = randomUUID(),
  ): StoredRun {
    const starting = outcome.status === 'starting';
    return {
      id,
      scheduledJobId: job.id,
      scheduledFor,
      trigger: 'schedule',
      ...outcome,
      sessionId: null,
      runId: null,
      workflowRunId: null,
      reviewId: null,
      resetAt: null,
      startedAt: starting ? at : null,
      finishedAt: starting ? null : at,
      requestId: null,
      recordedAt: at,
    };
  }

  private outcome(
    job: ScheduledJob,
    now: Date,
    scheduledFor: Date,
    skipped: number,
  ): ScheduledRunOutcome {
    if (now.getTime() - scheduledFor.getTime() > MISSED_GRACE_MS)
      return { status: 'skipped', reason: 'missed', missedCount: skipped + 1 };
    return this.availableOutcome(job, now, skipped);
  }

  private availableOutcome(
    job: ScheduledJob,
    now: Date,
    skipped: number,
  ): ScheduledRunOutcome {
    if (this.store.hasActiveRun(job.id) && !this.queues(job))
      return { status: 'skipped', reason: 'overlap', missedCount: skipped };
    if (
      !this.authority?.workLaptopMode &&
      job.concurrency !== 'queue' &&
      !this.sessions.isIdleFor(OPERATOR_IDLE_MS, now)
    )
      return { status: 'skipped', reason: 'busy', missedCount: skipped };
    return { status: 'starting', reason: null, missedCount: skipped };
  }

  private queues(job: ScheduledJob): boolean {
    if (this.store.activeRuns(job.id) > 1 && !this.authority?.workLaptopMode) return false;
    if (job.concurrency === 'queue') return true;
    return (
      this.decision({
        category: 'concurrent-run',
        scope: { scheduledJobId: job.id, directory: job.directory },
        risk: 'routine',
      }) === 'allow'
    );
  }

  private async waitForResources(
    job: ScheduledJob,
    run: StoredRun,
    workspace: string | null,
  ) {
    if (!this.authority?.resourceHold) return;
    const deadline =
      Date.parse(run.recordedAt) + job.timeoutMinutes * MINUTE_MS;
    for (;;) {
      this.controller.signal.throwIfAborted();
      const hold = await this.authority.resourceHold(
        job,
        workspace,
        this.controller.signal,
      );
      if (!hold) {
        if (run.detail) {
          delete run.detail;
          this.store.updateRun(run);
          this.emitRun(run);
        }
        return;
      }
      if (hold !== run.detail) {
        this.authority.reportResourceWait?.(run.id, job.name, hold);
        run.detail = hold;
        this.store.updateRun(run);
        this.emitRun(run);
      }
      if (this.clock.now().getTime() >= deadline)
        throw new SessionError('busy', hold);
      await delay(
        Math.min(5000, deadline - this.clock.now().getTime()),
        undefined,
        { signal: this.controller.signal },
      );
    }
  }

  private async turn(job: ScheduledJob, run: StoredRun): Promise<void> {
    const deadline =
      Date.parse(run.recordedAt) + job.timeoutMinutes * MINUTE_MS;
    for (;;) {
      const ahead = this.store.earlierActiveRuns(
        job.id,
        run.id,
        run.recordedAt,
      );
      if (!ahead) {
        if (run.detail?.startsWith('Queue position ')) {
          delete run.detail;
          this.store.updateRun(run);
          this.emitRun(run);
        }
        return;
      }
      const detail = `Queue position ${ahead} behind the active run.`;
      if (run.detail !== detail) {
        run.detail = detail;
        this.store.updateRun(run);
        this.emitRun(run);
      }
      this.controller.signal.throwIfAborted();
      if (this.clock.now().getTime() >= deadline)
        throw new SessionError(
          'busy',
          'The previous run did not finish before this run timed out.',
        );
      await new Promise<void>(resolve => {
        this.clock.setTimer(resolve, QUEUE_POLL_MS);
      });
    }
  }

  private async authorize(
    job: ScheduledJob,
    run: StoredRun,
  ): Promise<StoredRun> {
    const refusal = this.authority?.modeRefusal(job);
    if (refusal) throw new ScheduledJobLaunchError('access', refusal);
    let approval = this.approvalOf(job);
    if (!approval) return run;
    if (approval.state === 'withheld' && !this.profile?.binding(job.id)) {
      const current = this.store.get(job.id) ?? job;
      const { hash } = approval;
      await this.authority?.approveDefinition?.(job, run.id, hash, () => {
        this.approve(
          {
            action: 'approve',
            id: job.id,
            expectedRevision: current.revision,
            hash,
          },
          'policy',
        );
      });
      approval = this.approvalOf(job);
    }
    if (!approval || approval.state === 'withheld')
      throw new ScheduledJobLaunchError(
        'approval',
        `This automation needs your approval before it runs. ${approval?.reason ?? ''}`.trim(),
      );
    const stamped: StoredRun = {
      ...run,
      mode: job.mode,
      workspace: job.workspace,
      approvedHash: approval.hash,
    };
    this.store.updateRun(stamped);
    return stamped;
  }

  private suspend(job: ScheduledJob, now: Date): void {
    const suspended: ScheduledJob = {
      ...job,
      revision: job.revision + 1,
      nextRunAt: null,
      updatedAt: now.toISOString(),
    };
    if (this.store.replace(suspended, job.revision)) this.emitJob(suspended);
  }

  private launch(
    scheduledJob: ScheduledJob,
    run: StoredRun,
    operatorStarted = false,
    ciHead?: RedCiHead,
  ): void {
    const launching = Promise.resolve()
      .then(async () => {
        await this.turn(scheduledJob, run);
        this.controller.signal.throwIfAborted();
        await this.waitForResources(
          scheduledJob,
          run,
          ciHead?.directory ?? scheduledJob.directory,
        );
        run = await this.authorize(scheduledJob, run);
        this.controller.signal.throwIfAborted();
        const reviewed = await this.profile
          ?.verify(scheduledJob, this.controller.signal)
          .catch(error => {
            throw new ScheduledJobLaunchError(
              'catalog',
              error instanceof Error
                ? error.message
                : 'Review the current automation definition.',
            );
          });
        if (reviewed?.task) {
          this.markStarted(run.id, { sessionId: null, runId: null });
          const result = await runProfileAutomationCommand(
            reviewed.task,
            this.controller.signal,
          );
          const completed =
            result.code === 0 && !result.timedOut && !result.outputTruncated;
          this.markFinished(run.id, {
            status: completed ? 'completed' : 'failed',
            reason: null,
            detail: completed
              ? 'Reviewed command completed.'
              : 'The reviewed command did not complete within its limits.',
            reviewId: null,
            resetAt: null,
          });
          return;
        }
        return this.launcher.launch(
          {
            scheduledJob,
            run: publicRun(run),
            operatorStarted,
            ciHead,
            workflowIdentity: reviewed?.workflowIdentity,
            previousReport: this.store.previousReport(scheduledJob.id),
          },
          {
            admitBy:
              Date.parse(run.recordedAt) +
              scheduledJob.timeoutMinutes * MINUTE_MS,
            waiting: detail => {
              const current = this.store.run(run.id);
              if (
                !current ||
                current.finishedAt ||
                current.detail === (detail ?? undefined)
              )
                return;
              if (detail) current.detail = detail;
              else delete current.detail;
              this.store.updateRun(current);
              this.emitRun(current);
            },
            started: link => this.markStarted(run.id, link),
            finished: outcome => this.markFinished(run.id, outcome),
          },
        );
      })
      .catch(error => this.abandon(run.id, error))
      .catch(() => undefined)
      .finally(() => this.launches.delete(launching));
    this.launches.add(launching);
  }

  private abandon(runId: string, error: unknown): void {
    const run = this.store.run(runId);
    if (
      run?.status !== 'starting' &&
      !(run?.status === 'running' && !run.runId)
    )
      return;
    const abandonedOutcome = this.abandonedOutcome(error);
    const unstarted =
      abandonedOutcome.status === 'skipped' ||
      abandonedOutcome.status === 'unavailable';
    const abandoned: StoredRun = {
      ...run,
      ...abandonedOutcome,
      ...(error instanceof ScheduledJobLaunchError ||
      error instanceof SessionError
        ? { detail: error.message.slice(0, 400) }
        : {}),
      startedAt: unstarted ? null : run.startedAt,
      finishedAt: this.clock.now().toISOString(),
    };
    this.store.updateRun(abandoned);
    this.emitRun(abandoned);
  }

  private abandonedOutcome(
    error: unknown,
  ): Pick<ScheduledJobRun, 'status' | 'reason' | 'resetAt'> {
    if (this.closed)
      return { status: 'interrupted', reason: 'restart', resetAt: null };
    if (error instanceof SessionError && error.code === 'busy')
      return { status: 'skipped', reason: 'busy', resetAt: null };
    if (error instanceof ScheduledJobLimitError)
      return { status: 'unavailable', reason: 'limit', resetAt: error.resetAt };
    if (error instanceof ScheduledJobLaunchError)
      return { status: 'failed', reason: error.reason, resetAt: null };
    return { status: 'failed', reason: null, resetAt: null };
  }

  private markStarted(runId: string, link: ScheduledJobRunLink): void {
    const run = this.store.run(runId);
    if (
      run?.status !== 'starting' &&
      !(run?.status === 'running' && !run.runId)
    )
      return;
    const running: StoredRun = { ...run, ...link, status: 'running' };
    this.store.updateRun(running);
    this.emitRun(running);
  }

  private markFinished(runId: string, outcome: ScheduledJobRunOutcome): void {
    const run = this.store.run(runId);
    if (run?.status !== 'running' && run?.status !== 'starting') return;
    const { report, ...result } = outcome;
    const finished: StoredRun = {
      ...run,
      ...result,
      ...(outcome.status === 'completed' && report
        ? automationReport(
            report,
            this.store.previousReport(run.scheduledJobId),
          )
        : {}),
      finishedAt: this.clock.now().toISOString(),
    };
    this.store.updateRun(finished);
    this.emitRun(finished);
  }

  private current(
    job: ScheduledJob | undefined,
    expectedRevision: number,
  ): ScheduledJob {
    if (!job) throw new ScheduledJobError('not-found', 'Automation not found.');
    if (job.revision !== expectedRevision) throw staleRevision();
    return job;
  }

  private firstRun(
    definition: Pick<ScheduledJobDefinition, 'schedule' | 'timeZone'>,
    now: Date,
  ): string {
    try {
      return nextOccurrence(
        definition.schedule,
        now,
        definition.timeZone,
      ).toISOString();
    } catch (error) {
      if (error instanceof ScheduleError)
        throw new ScheduledJobError('invalid-request', error.message);
      throw error;
    }
  }

  private write(
    job: ScheduledJob,
    expectedRevision: number | null,
    resetCheck = false,
    approval?: StoredApproval,
  ): void {
    this.store.transact(() => {
      if (expectedRevision === null) this.store.insert(job);
      else if (!this.store.replace(job, expectedRevision))
        throw staleRevision();
      if (approval) this.store.saveApproval(job.id, approval);
      if (resetCheck && expectedRevision !== null)
        this.store.saveCheckHash(job.id, null);
    });
    this.store.committed(() => {
      this.checks.get(job.id)?.abort();
      this.emitJob(job);
      this.arm();
    });
  }

  private emitJob(scheduledJob: ScheduledJob): void {
    this.emit({
      type: 'scheduled-job-changed',
      scheduledJob: structuredClone(this.visible(scheduledJob)),
    });
  }

  private visible(job: ScheduledJob): ScheduledJob {
    const binding = this.profile?.binding(job.id);
    const approval = this.approvalOf(job);
    const shown = approval ? { ...job, approval } : job;
    return binding
      ? {
          ...shown,
          profileOwnership: binding.retired ? 'withheld' : 'managed',
        }
      : shown;
  }

  private assertManual(id: string) {
    if (this.profile?.binding(id))
      throw new ScheduledJobError(
        'invalid-request',
        'This automation is managed by the profile. Edit it in Your setup.',
      );
  }

  private assertProfileReady(id: string) {
    try {
      this.profile?.assertReady(id);
    } catch {
      throw new ScheduledJobError(
        'invalid-request',
        'Review the current profile automation before starting it.',
      );
    }
  }

  private emitRun(run: StoredRun): void {
    this.emit({ type: 'scheduled-job-run-changed', run: publicRun(run) });
  }

  private disarm(): void {
    if (this.timer != null) this.clock.clearTimer(this.timer);
    this.timer = undefined;
  }

  private arm(): void {
    this.disarm();
    if (this.closed) return;
    const next = this.store.earliestNextRunAt(new Set(this.checks.keys()));
    if (!next) return;
    const delay = Math.min(
      Math.max(Date.parse(next) - this.clock.now().getTime(), 0),
      MAX_TIMER_DELAY_MS,
    );
    this.timer = this.clock.setTimer(() => {
      this.timer = undefined;
      this.fire();
    }, delay);
  }

  private fire(): void {
    try {
      this.tick();
    } catch {
      if (this.closed) return;
      hostDiagnostic('Automations could not be checked. Retrying shortly.');
      this.disarm();
      this.timer = this.clock.setTimer(() => {
        this.timer = undefined;
        this.fire();
      }, RETRY_DELAY_MS);
    }
  }
}
