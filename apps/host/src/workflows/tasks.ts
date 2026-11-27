import {
  resolvedWorkflowSchema,
  workflowDefinitionLimits,
  type CreateSessionInput,
  type DesktopEvent,
  type WorkflowIsolation,
  type WorkflowRun,
  type ResolvedWorkflow,
  type ScheduledJob,
  type ScheduledJobSessionOrigin,
  type StartWorkflowTaskInput,
} from '@nesvo/contracts';
import { createHash, randomUUID } from 'node:crypto';
import { workflowLaunchFingerprints } from './orchestrator';
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, extname, isAbsolute, join } from 'node:path';
import { adoptLegacyFolder } from './legacy-folders';
import { automationContext } from '../scheduled-jobs/reports';
import { profileWorkflowIdentity } from '../scheduled-jobs/profile-workflow-identity';
import { savedSkillInput } from '../skills/service';
import {
  BudgetRefusal,
  SessionError,
  confirmClaudeEffort,
  confirmCodexEffort,
  type WorkflowTurnState,
  type RunFinished,
  type SessionService,
} from '../sessions/service';
import {
  WorkspaceIsolationError,
  createTaskWorktree,
  removeTaskWorktree,
  worktreeSlug,
} from '../workspace/isolation';
import {
  DefinitionError,
  loadCatalog,
  loadSpec,
  resolveWorkflow,
  resolveWriteRoots,
  type LoadedSpec,
} from './definitions';
import {
  WorkflowRunError,
  type AuthorPort,
  type AuthorTurn,
  type WorkflowRunner,
  type RunnerStore,
  turnMessageId,
} from './runner';

export const PLAN_INSTRUCTION =
  'Produce a plan for this task. Do not change files.';
export const IMPLEMENT_INSTRUCTION = 'Implement the task as planned.';

const PLAN_TEXT_LIMIT = 60_000;
const SNAPSHOT_FILE = /^([0-9a-f-]{36})\.md$/;

export type WorkflowAutomationContext = {
  previousReport?: string;
  browser?: boolean;
  prompt?: string;
  promptSkill?: WorkflowRun['promptSkill'];
  profileWorkflowIdentity?: string;
  origin?: ScheduledJobSessionOrigin;
  promptTask?: Pick<ScheduledJob, 'prompt' | 'promptSkill' | 'agentTask' | 'timeoutMinutes'>;
  fullAccess?: (sessionId: string) => Promise<void>;
  started?: (sessionId: string, directory: string) => void;
};

function resolvePromptTask(
  input: StartWorkflowTaskInput,
  task: NonNullable<WorkflowAutomationContext['promptTask']>,
  previousReport: string | undefined,
): { loaded: LoadedSpec; workflow: ResolvedWorkflow } {
  const name = 'automation-task';
  const body = automationContext(task.prompt, previousReport);
  const settings = { ...task.agentTask };
  delete settings.session_control;
  const definition = {
    ...settings,
    name: 'task',
    type: 'agent',
    phase: 'pre-done',
    mode: input.mode,
    timeout: `${task.timeoutMinutes}m`,
    body,
    ...(task.promptSkill ? { prompt_skill: task.promptSkill } : {}),
  };
  const source = {
    scope: 'global' as const,
    path: `builtin:${name}`,
    contentHash: createHash('sha256').update(JSON.stringify(definition)).digest('hex'),
  };
  return {
    loaded: { source, spec: { workflow: name, title: input.title, body } },
    workflow: resolvedWorkflowSchema.parse({
      name,
      source,
      steps: [{ ...definition, source }],
    }),
  };
}

type AuthorSessions = Pick<
  SessionService,
  | 'turnState'
  | 'turnReply'
  | 'failedSkillTurn'
  | 'sendWorkflowTurn'
  | 'continueWithFeedback'
  | 'stopActive'
>;

type TaskSessions = Pick<
  SessionService,
  'create' | 'onFolderReleased' | 'onRunFinished' | 'setAgentStep'
>;

type TaskStore = Pick<
  RunnerStore,
  'insertRun' | 'replaceRun' | 'getRun' | 'activeRunForDirectory' | 'prune'
>;

type TaskRunner = Pick<WorkflowRunner, 'advanceRun' | 'waitingForIdle'>;

export type TaskWorktrees = {
  create: typeof createTaskWorktree;
  remove: typeof removeTaskWorktree;
};

const gitWorktrees: TaskWorktrees = {
  create: createTaskWorktree,
  remove: removeTaskWorktree,
};

export class SpecSnapshots {
  private readonly root: string;

  constructor(dataDirectory: string) {
    this.root = adoptLegacyFolder(
      dataDirectory,
      'workflow-specs',
      'pipeline-specs',
    );
  }

  write(runId: string, body: string): void {
    mkdirSync(this.root, { recursive: true, mode: 0o700 });
    writeFileSync(this.path(runId), body, { mode: 0o600 });
  }

  read(runId: string): string | null {
    try {
      return readFileSync(this.path(runId), 'utf8');
    } catch {
      return null;
    }
  }

  prune(exists: (runId: string) => boolean): void {
    let names: string[];
    try {
      names = readdirSync(this.root);
    } catch {
      return;
    }
    for (const name of names) {
      const runId = SNAPSHOT_FILE.exec(name)?.[1];
      if (!runId || exists(runId)) continue;
      try {
        unlinkSync(join(this.root, name));
      } catch {
        continue;
      }
    }
  }

  private path(runId: string): string {
    return join(this.root, `${runId}.md`);
  }
}

export const runEnvironment = (
  run: Pick<WorkflowRun, 'id' | 'projectRoot'>,
): Record<string, string> => ({
  NESVO_RUN_ID: run.id,
  NESVO_PROJECT_ROOT: run.projectRoot,
});

export const planPrompt = (spec: string) => `${spec}\n\n${PLAN_INSTRUCTION}`;

export const implementPrompt = (spec: string, plan: string | null) =>
  plan
    ? `${spec}\n\nPlan:\n${plan.slice(0, PLAN_TEXT_LIMIT)}\n\n${IMPLEMENT_INSTRUCTION}`
    : `${spec}\n\n${IMPLEMENT_INSTRUCTION}`;

export const createSessionAuthor = ({
  sessions,
  store,
  snapshots,
}: {
  sessions: AuthorSessions;
  store: Pick<RunnerStore, 'getRun'>;
  snapshots: Pick<SpecSnapshots, 'read'>;
}): AuthorPort => {
  const send = (run: WorkflowRun, turn: AuthorTurn): 'sent' | 'busy' | 'unavailable' => {
    const sessionId = run.sessionId!;
    if (turn.kind === 'correction')
      return sessions.continueWithFeedback(sessionId, turn.prompt, turn.messageId);
    const spec = snapshots.read(run.id);
    if (spec === null) return 'unavailable';
    const plan = sessions.turnReply(
      sessionId,
      turnMessageId(run.id, 'plan', 1),
    );
    const parent = run.parent ? store.getRun(run.parent.runId) : undefined;
    const worktree = run.isolation ?? parent?.isolation;
    const skill = run.promptSkill && (turn.kind === 'plan' || !plan)
      ? savedSkillInput(run.promptSkill, worktree
          ? { projectDirectory: parent?.projectRoot ?? run.projectRoot, directory: worktree.worktree }
          : undefined)
      : undefined;
    return turn.kind === 'plan'
      ? sessions.sendWorkflowTurn({
          sessionId,
          messageId: turn.messageId,
          text: planPrompt(spec),
          ...skill,
          readOnly: true,
        })
      : sessions.sendWorkflowTurn({
          sessionId,
          messageId: turn.messageId,
          text: run.parent && !plan ? spec : implementPrompt(spec, plan),
          ...skill,
        });
  };
  return {
    turnState: (run, messageId): WorkflowTurnState =>
      run.sessionId ? sessions.turnState(run.sessionId, messageId) : 'none',
    failedSkillTurn: (run, messageId) =>
      run.sessionId ? sessions.failedSkillTurn(run.sessionId, messageId) : null,
    sendTurn: turn => {
      const run = store.getRun(turn.runId);
      if (!run?.sessionId) return 'unavailable';
      try {
        return send(run, turn);
      } catch (error) {
        if (error instanceof BudgetRefusal) return { refusal: error.message };
        if (error instanceof SessionError && error.code === 'busy') return 'busy';
        return 'unavailable';
      }
    },
    stop: runId => {
      const sessionId = store.getRun(runId)?.sessionId;
      if (sessionId) sessions.stopActive(sessionId);
    },
  };
};

export const bindRunEvents = (
  sessions: Pick<TaskSessions, 'onFolderReleased' | 'onRunFinished'>,
  runner: TaskRunner,
): { idle: () => void; release: () => void } => {
  const idle = () => {
    for (const runId of runner.waitingForIdle())
      void runner.advanceRun(runId).catch(() => undefined);
  };
  const releaseFolders = sessions.onFolderReleased(idle);
  const releaseRuns = sessions.onRunFinished((finished: RunFinished) => {
    if (finished.workflowRunId)
      void runner.advanceRun(finished.workflowRunId).catch(() => undefined);
  });
  return {
    idle,
    release: () => {
      releaseFolders();
      releaseRuns();
    },
  };
};

const bounded = (value: string, limit: number) =>
  value.length > limit ? `${value.slice(0, limit - 1)}…` : value;

const isolationFailure = (error: WorkspaceIsolationError) =>
  new WorkflowRunError(
    error.code === 'timed-out' ||
      error.code === 'cancelled' ||
      error.code === 'git-unavailable' ||
      error.code === 'git-failed'
      ? 'unavailable'
      : 'invalid-request',
    error.message,
  );

const definitionFailure = (error: unknown): WorkflowRunError => {
  if (!(error instanceof DefinitionError))
    return new WorkflowRunError(
      'unavailable',
      'The task spec could not be read. Verify the folder and try again.',
    );
  if (error.kind === 'not-found' && error.issues.length === 0)
    return new WorkflowRunError('invalid-directory', error.message);
  if (error.kind === 'cancelled' || error.kind === 'timeout')
    return new WorkflowRunError('unavailable', error.message);
  const issues = error.issues
    .filter(issue => issue.severity === 'error')
    .slice(0, 8)
    .map(issue => `${issue.path}${issue.line ? `:${issue.line}` : ''}: ${issue.message}`);
  return new WorkflowRunError(
    'invalid-request',
    bounded([error.message, ...issues].join('\n'), 4000),
  );
};

export class WorkflowTasks {
  private starting = false;
  private readonly pending = new Set<Promise<unknown>>();

  constructor(
    private readonly ports: {
      store: TaskStore;
      runner: TaskRunner;
      sessions: TaskSessions;
      snapshots: SpecSnapshots;
      dataDirectory: string;
      emit: (event: DesktopEvent) => void;
      worktrees?: TaskWorktrees;
      beforeCreate?: (input: StartWorkflowTaskInput, id: string, title: string, signal: AbortSignal) => Promise<unknown>;
    },
  ) {}

  async start(
    input: StartWorkflowTaskInput,
    signal: AbortSignal,
    automation?: WorkflowAutomationContext,
  ): Promise<WorkflowRun> {
    if (automation && input.mode === 'full-access' && !automation.fullAccess)
      throw new WorkflowRunError('invalid-request', 'Full access requires an operator-started workflow task.');
    if (this.starting)
      throw new WorkflowRunError(
        'busy',
        'A workflow task is already starting. Try again shortly.',
      );
    this.starting = true;
    try {
      return await this.begin(input, signal, automation);
    } finally {
      this.starting = false;
    }
  }

  async close(): Promise<void> {
    await Promise.all(this.pending);
  }

  private async begin(
    input: StartWorkflowTaskInput,
    signal: AbortSignal,
    automation?: WorkflowAutomationContext,
  ): Promise<WorkflowRun> {
    const directory = this.resolveDirectory(input.directory);
    const specPath = isAbsolute(input.specPath)
      ? input.specPath
      : join(directory, input.specPath);
    let projectRoot: string;
    let loaded: LoadedSpec;
    let workflow: ResolvedWorkflow;
    let launchFingerprints: WorkflowRun['launchFingerprints'];
    try {
      projectRoot = (await resolveWriteRoots(directory, signal)).projectRoot;
      this.ensureIdle(projectRoot);
      if (automation?.promptTask) {
        ({ loaded, workflow } = resolvePromptTask(input, automation.promptTask, automation.previousReport));
      } else {
        loaded = await loadSpec(specPath, directory, signal);
        const catalog = await loadCatalog(directory, signal);
        workflow = resolveWorkflow(input.workflowName, catalog);
        launchFingerprints = workflowLaunchFingerprints(workflow, catalog);
      }
      if (
        automation?.profileWorkflowIdentity &&
        profileWorkflowIdentity(workflow, loaded.source) !==
          automation.profileWorkflowIdentity
      )
        throw new WorkflowRunError(
          'invalid-request',
          'The reviewed workflow or task spec changed.',
        );
      if (automation?.browser && !automation.promptTask) {
        const steps = workflow.steps.filter(step => step.needs.includes('browser'));
        if (workflow.source.scope !== 'global' || !steps.length || steps.some(step => step.source.scope !== 'global'))
          throw new WorkflowRunError(
            'invalid-request',
            'Browser access requires a global workflow with browser steps from your own workflows folder.',
          );
      }
    } catch (error) {
      if (error instanceof WorkflowRunError) throw error;
      throw definitionFailure(error);
    }
    if (input.effort) {
      if (input.provider === 'Claude Code')
        await confirmClaudeEffort(input.effort, signal);
      else await confirmCodexEffort(input.model, input.effort, signal);
    }
    this.ensureIdle(projectRoot);
    const runId = randomUUID();
    const title = bounded(
      input.title ??
        loaded.spec.title ??
        (basename(loaded.source.path, extname(loaded.source.path)) || 'Task spec'),
      workflowDefinitionLimits.specTitle,
    );
    let isolation: WorkflowIsolation | null = null;
    await this.ports.beforeCreate?.(input, runId, title, signal);
    if (input.isolation === 'worktree') {
      try {
        isolation = await this.worktrees.create({
          projectDirectory: projectRoot,
          dataDirectory: this.ports.dataDirectory,
          slug: worktreeSlug(title, 'task'),
          runId,
          signal,
        });
      } catch (error) {
        if (error instanceof WorkspaceIsolationError) throw isolationFailure(error);
        throw new WorkflowRunError(
          'unavailable',
          'The task worktree could not be created. Try again.',
        );
      }
    }
    try {
      const granted = input.mode === 'full-access' && !!automation?.fullAccess;
      const run = this.record(input, {
        runId,
        title,
        projectRoot,
        loaded,
        body: automation && !automation.promptTask
          ? automationContext([loaded.spec.body, automation.prompt].filter(Boolean).join('\n\n'), automation.previousReport)
          : loaded.spec.body,
        workflow,
        launchFingerprints,
        sessionControl: !automation || automation.promptTask?.agentTask?.session_control === true,
        promptTask: !!automation?.promptTask,
        browser: !!(automation?.promptTask && automation.browser),
        isolation,
        promptSkill: automation?.promptSkill,
        automationOrigin: automation?.origin,
        granted,
      });
      if (!run.sessionId) return run;
      if (automation?.promptTask?.agentTask?.session_control)
        this.ports.sessions.setAgentStep(run.sessionId, { sessionControl: true });
      if (granted)
        try {
          await automation!.fullAccess!(run.sessionId);
        } catch (error) {
          this.replace(run, {
            status: 'failed',
            attention: 'Full access could not be granted to the task session.',
            finishedAt: new Date().toISOString(),
          });
          throw error;
        }
      automation?.started?.(run.sessionId, run.directory);
      if (!run.awaitingFullAccess) this.track(this.ports.runner.advanceRun(runId));
      return run;
    } catch (error) {
      if (isolation && !this.ports.store.getRun(runId))
        await this.worktrees
          .remove({
            projectDirectory: projectRoot,
            dataDirectory: this.ports.dataDirectory,
            worktree: isolation.worktree,
            signal: new AbortController().signal,
          })
          .catch(() => undefined);
      throw error;
    }
  }

  private get worktrees(): TaskWorktrees {
    return this.ports.worktrees ?? gitWorktrees;
  }

  private record(
    input: StartWorkflowTaskInput,
    {
      runId,
      title,
      projectRoot,
      loaded,
      body,
      workflow,
      launchFingerprints,
      sessionControl,
      promptTask,
      browser,
      isolation,
      promptSkill,
      automationOrigin,
      granted,
    }: {
      runId: string;
      title: string;
      projectRoot: string;
      loaded: LoadedSpec;
      body: string;
      workflow: ResolvedWorkflow;
      launchFingerprints: WorkflowRun['launchFingerprints'];
      sessionControl: boolean;
      promptTask: boolean;
      browser: boolean;
      isolation: WorkflowIsolation | null;
      promptSkill?: WorkflowRun['promptSkill'];
      automationOrigin?: ScheduledJobSessionOrigin;
      granted?: boolean;
    },
  ): WorkflowRun {
    this.ensureIdle(projectRoot);
    const runDirectory = isolation
      ? this.resolveDirectory(isolation.worktree)
      : projectRoot;
    this.ports.snapshots.write(runId, body);
    const now = new Date().toISOString();
    const run: WorkflowRun = {
      id: runId,
      revision: 1,
      workflow,
      ...(launchFingerprints ? { launchFingerprints } : {}),
      ...(sessionControl ? { sessionControl: true as const } : {}),
      ...(promptTask ? { manual: true as const, promptTask: true as const } : {}),
      specPath: loaded.source.path,
      specHash: loaded.source.contentHash,
      specTitle: title,
      ...(promptSkill ? { promptSkill } : {}),
      sessionId: null,
      directory: runDirectory,
      projectRoot,
      isolation,
      gateProvider: input.gateProvider,
      gateModel: input.gateModel,
      status: 'pending',
      ...(input.mode === 'full-access' && !granted
        ? { awaitingFullAccess: true as const }
        : {}),
      ...(workflow.lanes && input.forceFullLane ? { forceFullLane: true } : {}),
      phase: promptTask ? 'pre-done' : null,
      currentStepIndex: null,
      attention: null,
      createdAt: now,
      updatedAt: now,
      finishedAt: null,
    };
    if (!this.ports.store.insertRun(run))
      throw new WorkflowRunError('unavailable', 'The run could not be saved. Try again.');
    this.ports.emit({ type: 'workflow-run-changed', run });
    const sessionInput: CreateSessionInput = {
      title: bounded(title, 100),
      provider: input.provider,
      model: input.model,
      mode: input.mode === 'full-access' ? 'read-only' : input.mode,
      directory: runDirectory,
      ...(browser ? { browser: true } : {}),
      ...(input.effort ? { effort: input.effort } : {}),
    };
    let sessionId: string;
    try {
      sessionId = this.ports.sessions.create(sessionInput, {
        origin: { kind: 'workflow', runId, automation: automationOrigin },
      }).id;
    } catch (error) {
      this.replace(run, {
        status: 'failed',
        attention: 'The task session could not be created.',
        finishedAt: new Date().toISOString(),
      });
      throw error instanceof SessionError
        ? error
        : new WorkflowRunError('unavailable', 'The task session could not be created.');
    }
    const linked = this.replace(run, { sessionId });
    if (!linked)
      throw new WorkflowRunError('unavailable', 'The run could not be linked to its session.');

    this.ports.store.prune(projectRoot);
    this.ports.snapshots.prune(id => Boolean(this.ports.store.getRun(id)));
    return linked;
  }

  private replace(
    run: WorkflowRun,
    changes: Partial<Pick<WorkflowRun, 'sessionId' | 'status' | 'attention' | 'finishedAt'>>,
  ): WorkflowRun | null {
    const next: WorkflowRun = {
      ...run,
      ...changes,
      revision: run.revision + 1,
      updatedAt: new Date().toISOString(),
    };
    if (!this.ports.store.replaceRun(next, run.revision)) return null;
    this.ports.emit({ type: 'workflow-run-changed', run: next });
    return next;
  }

  private ensureIdle(projectRoot: string): void {
    if (this.ports.store.activeRunForDirectory(projectRoot))
      throw new WorkflowRunError(
        'busy',
        'A workflow run is already active for this project. Stop it or wait until it ends.',
      );
  }

  private resolveDirectory(directory: string): string {
    try {
      if (!isAbsolute(directory) || !statSync(directory).isDirectory())
        throw new Error('Invalid directory');
      return realpathSync(directory);
    } catch {
      throw new WorkflowRunError(
        'invalid-directory',
        'The directory does not exist or cannot be accessed. Enter its absolute path.',
      );
    }
  }

  private track(promise: Promise<unknown>): void {
    const settled = promise.catch(() => undefined);
    this.pending.add(settled);
    void settled.finally(() => this.pending.delete(settled));
  }
}
