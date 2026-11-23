import { createHash } from 'node:crypto';
import {
  createSessionSchema,
  isWritableSessionMode,
  type CreateSessionInput,
  type ScheduledJob,
  type WorkflowRun,
  type ScheduledJobRun,
  type Session,
  type StartWorkflowTaskInput,
} from '@nesvo/contracts';
import {
  BudgetRefusal,
  FolderBusyError,
  SessionError,
  confirmCodexEffort,
  type RunOutcome,
  type SessionService,
} from '../sessions/service';
import { WorkflowRunError } from '../workflows/runner';
import type { WorkflowAutomationContext } from '../workflows/tasks';
import { savedSkillInput } from '../skills/service';
import { FolderError, resolveFolder } from '../workspace/folder';
import {
  WorkspaceIsolationError,
  isRepositoryRoot,
} from '../workspace/isolation';
import { type ProviderUsageService } from '../providers/usage-service';
import { holdsProvider, ProviderLimitGate } from './limit-gate';
import { prepareCiHead, type RedCiHead } from './red-ci';
import { automationContext } from './reports';
import type { AutomationAccess } from './authority';
import {
  OPERATOR_IDLE_MS,
  ScheduledJobLaunchError,
  ScheduledJobLimitError,
  systemClock,
  type ScheduledJobLaunch,
  type ScheduledJobLauncher,
  type ScheduledJobRunOutcome,
  type ScheduledJobRunProgress,
  type SchedulerClock,
} from './service';

const MINUTE_MS = 60_000;
const WORKFLOW_POLL_MS = 1_000;
const SESSION_PROVIDERS = {
  claude: 'Claude Code',
  codex: 'Codex',
} as const satisfies Record<ScheduledJob['provider'], Session['provider']>;

type LauncherSessions = Pick<
  SessionService,
  | 'create'
  | 'createAutomationSession'
  | 'send'
  | 'stop'
  | 'finished'
  | 'folderBusyMessage'
  | 'whenFolderFree'
  | 'isIdleFor'
  | 'linkPullRequest'
  | 'grantAutomationFullAccess'
  | 'slashSkill'
>;

export type ScheduledReviews = {
  start: (job: ScheduledJob, runId: string) => Promise<number>;
};

export type ScheduledWorkflows = {
  start: (
    input: StartWorkflowTaskInput,
    signal: AbortSignal,
    automation?: WorkflowAutomationContext,
  ) => Promise<WorkflowRun>;
  getRun: (runId: string) => WorkflowRun | undefined;
  stop: (runId: string) => unknown;
  report?: (runId: string) => string;
};

const WORKFLOW_SETTLED = new Set<WorkflowRun['status']>([
  'passed',
  'failed',
  'rejected',
  'stopped',
  'interrupted',
]);

type DeadlineClock = Pick<SchedulerClock, 'now' | 'setTimer' | 'clearTimer'>;

export const firstMessageId = (runId: string): string => {
  const hex = createHash('sha256')
    .update(`scheduled-job-run:${runId}`)
    .digest('hex');
  const variant = ((Number.parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

const localDateTime = (at: Date, timeZone: string): string => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(at)
      .map(part => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
};

export const scheduledSessionTitle = (job: ScheduledJob, at: Date): string =>
  `${job.name} · ${localDateTime(at, job.timeZone)}`;

const sessionInput = (
  job: ScheduledJob,
  directory: string,
  at: Date,
): CreateSessionInput => {
  const parsed = createSessionSchema.safeParse({
    title: scheduledSessionTitle(job, at),
    provider: SESSION_PROVIDERS[job.provider],
    model: job.model,
    mode: job.mode === 'full-access' ? 'read-only' : job.mode,
    directory,
    ...(job.effort ? { effort: job.effort } : {}),
    ...(job.browser && !job.workflow ? { browser: true } : {}),
  });
  if (!parsed.success)
    throw new ScheduledJobLaunchError(
      'catalog',
      'The saved model or reasoning effort is not supported. No provider turn was started.',
    );
  return parsed.data;
};

const toRunOutcome = (
  outcome: RunOutcome,
  timedOut: boolean,
): ScheduledJobRunOutcome => {
  if (outcome.state === 'completed')
    return {
      status: 'completed',
      reason: null,
      reviewId: outcome.reviewId,
      resetAt: null,
      report: outcome.text,
    };
  if (outcome.state === 'failed' && outcome.limit)
    return {
      status: 'unavailable',
      reason: 'limit',
      reviewId: null,
      resetAt: outcome.limit.resetsAt,
    };
  if (timedOut && (outcome.state === 'stopped' || outcome.state === 'failed'))
    return {
      status: 'failed',
      reason: 'timeout',
      reviewId: null,
      resetAt: null,
    };
  if (outcome.state === 'stopped')
    return { status: 'stopped', reason: null, reviewId: null, resetAt: null };
  if (outcome.state === 'interrupted')
    return {
      status: 'interrupted',
      reason:
        outcome.interruption === 'provider-disconnected' ? null : 'restart',
      reviewId: null,
      resetAt: null,
    };
  return { status: 'failed', reason: null, reviewId: null, resetAt: null };
};

const toWorkflowOutcome = (
  status: WorkflowRun['status'],
  timedOut: boolean,
): ScheduledJobRunOutcome => {
  if (status === 'passed')
    return { status: 'completed', reason: null, reviewId: null, resetAt: null };
  if (status === 'stopped')
    return timedOut
      ? { status: 'failed', reason: 'timeout', reviewId: null, resetAt: null }
      : { status: 'stopped', reason: null, reviewId: null, resetAt: null };
  if (status === 'interrupted')
    return {
      status: 'interrupted',
      reason: null,
      reviewId: null,
      resetAt: null,
    };
  return { status: 'failed', reason: null, reviewId: null, resetAt: null };
};

const workflowStartFailure = (error: unknown, directory: string): unknown => {
  if (error instanceof SessionError && error.code === 'invalid-request')
    return new ScheduledJobLaunchError('catalog', error.message);
  if (!(error instanceof WorkflowRunError)) return error;
  if (error.code === 'busy') return new SessionError('busy', error.message);
  if (error.code === 'invalid-request')
    return new ScheduledJobLaunchError('catalog', error.message);
  if (error.code === 'invalid-directory')
    return new ScheduledJobLaunchError(
      directory ? 'catalog' : 'folder',
      error.message,
    );
  return error;
};

export class SessionLauncher implements ScheduledJobLauncher {
  private readonly controller = new AbortController();
  private readonly deadlines = new Set<unknown>();
  private readonly folderQueues = new Map<
    string,
    Set<ScheduledJobRunProgress>
  >();
  private readonly limits: ProviderLimitGate;

  constructor(
    private readonly sessions: LauncherSessions,
    usage: Pick<ProviderUsageService, 'read'>,
    private readonly clock: DeadlineClock = systemClock,
    private readonly folders: typeof resolveFolder = resolveFolder,
    private readonly workflows: ScheduledWorkflows | null = null,
    private readonly repositories: typeof isRepositoryRoot = isRepositoryRoot,
    private readonly reviews: ScheduledReviews | null = null,
    private readonly access: AutomationAccess | null = null,
  ) {
    this.limits = new ProviderLimitGate(usage, () => this.clock.now());
  }

  async launch(
    {
      scheduledJob,
      run,
      operatorStarted,
      previousReport,
      ciHead,
      workflowIdentity,
    }: ScheduledJobLaunch,
    progress: ScheduledJobRunProgress,
  ): Promise<void> {
    const signal = this.controller.signal;
    const limitedUntil = await this.limits.limitedUntil(scheduledJob.provider);
    if (limitedUntil) throw new ScheduledJobLimitError(limitedUntil);
    signal.throwIfAborted();
    const requestedDirectory = ciHead?.directory ?? scheduledJob.directory;
    const directory = requestedDirectory
      ? await this.folder(requestedDirectory, signal)
      : '';
    if (scheduledJob.pullRequestReview)
      return this.launchReviews(scheduledJob, run, progress);
    if (scheduledJob.workflow || scheduledJob.agentTask)
      return this.launchWorkflow(
        scheduledJob,
        scheduledJob.workflow,
        directory,
        run,
        progress,
        operatorStarted,
        previousReport,
        workflowIdentity,
      );
    const input = sessionInput(scheduledJob, directory, this.runTime(run));
    if (input.effort) await this.confirmEffort(input, signal);
    signal.throwIfAborted();
    this.ensureAvailable(scheduledJob, run, operatorStarted);
    if (directory && !isWritableSessionMode(scheduledJob.mode))
      await this.waitForFolder(scheduledJob, directory, progress);
    if (ciHead && !(await prepareCiHead(ciHead, directory, signal)))
      throw new ScheduledJobLaunchError(
        'folder',
        'The tracked checkout could not prepare the pull request head.',
      );
    const { sessionId, runId } = await this.start(
      input,
      scheduledJob,
      run,
      progress,
      previousReport,
      ciHead,
    );
    if (runId) this.watch(scheduledJob, sessionId, runId, progress);
    try {
      progress.started({ sessionId, runId });
      if (!runId)
        progress.finished({
          status: 'failed',
          reason: null,
          reviewId: null,
          resetAt: null,
        });
    } catch {
      return;
    }
  }

  close(): void {
    this.controller.abort();
    for (const deadline of this.deadlines) this.clock.clearTimer(deadline);
    this.deadlines.clear();
  }

  private ensureAvailable(
    job: ScheduledJob,
    run: ScheduledJobRun,
    operatorStarted?: boolean,
  ): void {
    if (
      job.concurrency !== 'queue' &&
      run.trigger === 'schedule' &&
      !operatorStarted &&
      !this.sessions.isIdleFor(OPERATOR_IDLE_MS)
    )
      throw new SessionError(
        'busy',
        'The operator was active when the automation was due.',
      );
  }

  private async waitForFolder(
    scheduledJob: ScheduledJob,
    directory: string,
    progress: ScheduledJobRunProgress,
  ): Promise<void> {
    const access = isWritableSessionMode(scheduledJob.mode) ? 'write' : 'read';
    const reason = this.sessions.folderBusyMessage?.(directory, access);
    const queue =
      this.folderQueues.get(directory) ?? new Set<ScheduledJobRunProgress>();
    const publish = () => {
      let position = 0;
      for (const entry of queue)
        entry.waiting?.('Folder queue position ' + ++position + '. ' + reason);
    };
    if (reason) {
      queue.add(progress);
      this.folderQueues.set(directory, queue);
      publish();
    }
    const waiting = new AbortController();
    const abort = () => waiting.abort();
    const deadline = this.clock.setTimer(
      abort,
      progress.admitBy === undefined
        ? scheduledJob.timeoutMinutes * MINUTE_MS
        : Math.max(0, progress.admitBy - this.clock.now().getTime()),
    );
    this.deadlines.add(deadline);
    this.controller.signal.addEventListener('abort', abort, { once: true });
    try {
      await this.sessions.whenFolderFree(
        directory,
        isWritableSessionMode(scheduledJob.mode) ? 'write' : 'read',
        waiting.signal,
      );
    } catch {
      this.controller.signal.throwIfAborted();
      throw new SessionError(
        'busy',
        'The automation folder stayed in use until the run timed out, so nothing started.',
      );
    } finally {
      this.clock.clearTimer(deadline);
      this.deadlines.delete(deadline);
      this.controller.signal.removeEventListener('abort', abort);
      if (queue.delete(progress)) {
        progress.waiting?.(null);
        if (queue.size) publish();
        else this.folderQueues.delete(directory);
      }
    }
  }

  private async launchWorkflow(
    scheduledJob: ScheduledJob,
    workflow: ScheduledJob['workflow'],
    directory: string,
    run: ScheduledJobRun,
    progress: ScheduledJobRunProgress,
    operatorStarted?: boolean,
    previousReport?: string,
    workflowIdentity?: string,
  ): Promise<void> {
    const signal = this.controller.signal;
    const workflows = this.workflows;
    if (!workflows)
      throw new ScheduledJobLaunchError(
        'catalog',
        'Workflows are not available on this host.',
      );
    const isolation =
      !workflowIdentity &&
      scheduledJob.workspace === 'worktree' &&
      directory &&
      (await this.repositories(directory, signal))
        ? 'worktree'
        : 'none';
    signal.throwIfAborted();
    this.ensureAvailable(scheduledJob, run, operatorStarted);
    let started: WorkflowRun;
    try {
      started = await workflows.start(
        {
          specPath: workflow?.specPath ?? 'builtin:automation-task',
          workflowName: workflow?.name ?? 'automation-task',
          ...(!workflow ? { title: scheduledJob.name } : {}),
          provider: SESSION_PROVIDERS[scheduledJob.provider],
          model: scheduledJob.model,
          ...(scheduledJob.effort ? { effort: scheduledJob.effort } : {}),
          mode: scheduledJob.mode,
          directory,
          isolation,
          gateProvider: scheduledJob.browser
            ? 'Claude Code'
            : SESSION_PROVIDERS[scheduledJob.provider],
          gateModel: 'default',
        },
        signal,
        {
          previousReport,
          browser: scheduledJob.browser,
          prompt: scheduledJob.browser ? scheduledJob.prompt : undefined,
          promptSkill: scheduledJob.promptSkill,
          ...(!workflow
            ? {
                promptTask: scheduledJob,
                origin: {
                  kind: 'scheduled-job',
                  scheduledJobId: scheduledJob.id,
                  runId: run.id,
                },
              }
            : {}),
          profileWorkflowIdentity: workflowIdentity,
          ...(scheduledJob.mode === 'full-access'
            ? {
                fullAccess: (sessionId: string) =>
                  this.sessions.grantAutomationFullAccess(sessionId, signal),
              }
            : {}),
          started: (sessionId, folder) => {
            if (
              isWritableSessionMode(scheduledJob.mode) &&
              scheduledJob.mode !== 'full-access'
            )
              this.access?.begin(sessionId, scheduledJob, run.id, folder);
          },
        },
      );
    } catch (error) {
      throw workflowStartFailure(error, directory);
    }
    this.watchWorkflow(
      scheduledJob,
      started.id,
      workflows,
      progress,
      started.sessionId,
    );
    try {
      progress.started({
        sessionId: started.sessionId,
        runId: null,
        workflowRunId: started.id,
      });
    } catch {
      return;
    }
  }

  private async launchReviews(
    scheduledJob: ScheduledJob,
    run: ScheduledJobRun,
    progress: ScheduledJobRunProgress,
  ): Promise<void> {
    if (!this.reviews)
      throw new ScheduledJobLaunchError(
        'catalog',
        'Pull request reviews are not available on this host.',
      );
    try {
      await this.reviews.start(scheduledJob, run.id);
    } catch (error) {
      throw new ScheduledJobLaunchError(
        'catalog',
        error instanceof Error
          ? error.message
          : 'The pull requests could not be listed.',
      );
    }
    try {
      progress.started({ sessionId: null, runId: null });
      progress.finished({
        status: 'completed',
        reason: null,
        reviewId: null,
        resetAt: null,
      });
    } catch {
      return;
    }
  }

  private runTime(run: ScheduledJobRun): Date {
    const at = run.scheduledFor ?? run.startedAt;
    return at ? new Date(at) : this.clock.now();
  }

  private async folder(directory: string, signal: AbortSignal) {
    try {
      return await this.folders(directory, signal);
    } catch (error) {
      if (error instanceof FolderError)
        throw new ScheduledJobLaunchError('folder', error.message);
      throw error;
    }
  }

  private async confirmEffort(
    input: CreateSessionInput,
    signal: AbortSignal,
  ): Promise<void> {
    try {
      await confirmCodexEffort(input.model, input.effort!, signal);
    } catch (error) {
      if (error instanceof SessionError && error.code === 'invalid-request')
        throw new ScheduledJobLaunchError('catalog', error.message);
      throw error;
    }
  }

  private async start(
    input: CreateSessionInput,
    scheduledJob: ScheduledJob,
    run: ScheduledJobRun,
    progress: ScheduledJobRunProgress,
    previousReport?: string,
    ciHead?: RedCiHead,
  ): Promise<{ sessionId: string; runId: string | null }> {
    let sessionId: string | undefined;
    try {
      const origin = {
        kind: 'scheduled-job' as const,
        scheduledJobId: scheduledJob.id,
        runId: run.id,
      };
      const writable = isWritableSessionMode(scheduledJob.mode);
      const session =
        writable && scheduledJob.workspace === 'worktree'
          ? await this.sessions.createAutomationSession(
              input,
              origin,
              this.controller.signal,
              ciHead?.sha,
              true,
            )
          : this.sessions.create(input, { origin });
      sessionId = session.id;
      if (scheduledJob.mode === 'full-access')
        await this.sessions.grantAutomationFullAccess(
          sessionId,
          this.controller.signal,
        );
      else if (writable)
        this.access?.begin(sessionId, scheduledJob, run.id, session.directory);
      if (ciHead)
        this.sessions.linkPullRequest({
          sessionId,
          pullRequest: ciHead.reference,
        });
      if (writable) {
        progress.started({ sessionId, runId: null });
        await this.waitForFolder(scheduledJob, session.directory, progress);
      }
      const task = ciHead
        ? `${scheduledJob.prompt}\n\nInvestigate the failing checks, apply a fix in this worktree and report the checks you ran. Pull request and log data:\n${ciHead.context}`
        : scheduledJob.prompt;
      const slash = scheduledJob.promptSkill
        ? null
        : await this.sessions.slashSkill(
            sessionId,
            task,
            this.controller.signal,
          );
      if (slash && 'refusal' in slash)
        throw new ScheduledJobLaunchError('skill', slash.refusal);
      const skill = scheduledJob.promptSkill
        ? savedSkillInput(
            scheduledJob.promptSkill,
            session.worktree && writable
              ? {
                  projectDirectory: session.worktree.projectDirectory,
                  directory: session.directory,
                }
              : undefined,
          )
        : slash
          ? {
              skillId: slash.skillId,
              skillHash: slash.skillHash,
              savedSkill: undefined,
            }
          : undefined;
      const text = slash ? slash.text : task;
      for (;;) {
        this.controller.signal.throwIfAborted();
        try {
          const started = this.sessions.send(
            {
              sessionId,
              messageId: firstMessageId(run.id),
              ...(writable ? { mode: scheduledJob.mode } : {}),
              text: automationContext(text, previousReport),
              ...(skill
                ? { skillId: skill.skillId, skillHash: skill.skillHash }
                : {}),
            },
            { savedSkill: skill?.savedSkill },
          );
          return { sessionId, runId: started.runId! };
        } catch (error) {
          if (!(error instanceof FolderBusyError)) throw error;
          await this.waitForFolder(scheduledJob, session.directory, progress);
        }
      }
    } catch (error) {
      if (sessionId) this.access?.end(sessionId);
      if (error instanceof BudgetRefusal && sessionId)
        return { sessionId, runId: null };
      if (error instanceof WorkspaceIsolationError)
        throw new ScheduledJobLaunchError('folder', error.message);
      if (error instanceof SessionError && error.code === 'invalid-directory')
        throw new ScheduledJobLaunchError('folder', error.message);
      throw error;
    }
  }

  private watchWorkflow(
    scheduledJob: ScheduledJob,
    workflowRunId: string,
    workflows: ScheduledWorkflows,
    progress: ScheduledJobRunProgress,
    sessionId: string | null,
  ): void {
    let timedOut = false;
    let poll: unknown;
    const deadline = this.clock.setTimer(() => {
      timedOut = true;
      try {
        workflows.stop(workflowRunId);
      } catch {
        return;
      }
    }, scheduledJob.timeoutMinutes * MINUTE_MS);
    this.deadlines.add(deadline);
    const check = () => {
      this.deadlines.delete(poll);
      const workflow = this.settledRun(workflows, workflowRunId);
      if (!workflow) return schedule();
      const { status } = workflow;
      this.clock.clearTimer(deadline);
      this.deadlines.delete(deadline);
      if (sessionId) this.access?.end(sessionId);
      try {
        progress.finished({
          ...toWorkflowOutcome(status, timedOut),
          ...(status === 'passed'
            ? { report: workflows.report?.(workflowRunId) }
            : {}),
          ...(status === 'failed' &&
          scheduledJob.promptSkill &&
          workflow.attention
            ? { detail: workflow.attention.slice(0, 400) }
            : {}),
        });
      } catch {
        return;
      }
    };
    const schedule = () => {
      poll = this.clock.setTimer(check, WORKFLOW_POLL_MS);
      this.deadlines.add(poll);
    };
    schedule();
  }

  private settledRun(
    workflows: ScheduledWorkflows,
    workflowRunId: string,
  ): WorkflowRun | null {
    try {
      const run = workflows.getRun(workflowRunId);
      return run && WORKFLOW_SETTLED.has(run.status) ? run : null;
    } catch {
      return null;
    }
  }

  private watch(
    scheduledJob: ScheduledJob,
    sessionId: string,
    runId: string,
    progress: ScheduledJobRunProgress,
  ): void {
    let timedOut = false;
    const deadline = this.clock.setTimer(() => {
      timedOut = true;
      try {
        this.sessions.stop({ sessionId, runId });
      } catch {
        return;
      }
    }, scheduledJob.timeoutMinutes * MINUTE_MS);
    this.deadlines.add(deadline);
    void this.sessions
      .finished(sessionId, runId)
      .then(
        outcome => {
          const result = toRunOutcome(outcome, timedOut);
          if (
            result.resetAt &&
            holdsProvider(scheduledJob.provider, outcome.limit?.windowId ?? null)
          )
            this.limits.remember(scheduledJob.provider, result.resetAt);
          if (
            scheduledJob.promptSkill &&
            result.status === 'failed' &&
            outcome.error
          )
            return { ...result, detail: outcome.error.slice(0, 400) };
          return result;
        },
        (): ScheduledJobRunOutcome => ({
          status: 'failed',
          reason: null,
          reviewId: null,
          resetAt: null,
        }),
      )
      .then(outcome => {
        this.clock.clearTimer(deadline);
        this.deadlines.delete(deadline);
        this.access?.end(sessionId);
        progress.finished(outcome);
      })
      .catch(() => undefined);
  }
}
