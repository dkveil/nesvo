import {
  childLimitMessage,
  createSessionSchema,
  findPullRequestUrls,
  parsePullRequestUrl,
  resolvedWorkflowSchema,
  type ResolvedWorkflowChildSession,
  type DesktopEvent,
  type Session,
  type WorkflowChildReport,
  type WorkflowRun,
} from '@nesvo/contracts';
import { createHash } from 'node:crypto';
import { realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { childModelIssues } from './child-models';
import type { SessionService } from '../sessions/service';
import type { SessionStore } from '../sessions/store';
import {
  inside,
  loadCatalog,
  resolveWorkflow,
  resolveWriteRoots,
} from './definitions';
import { filterResultText } from './evidence';
import { deterministicId, type StepExecution } from './runner';
import {
  FULL_ACCESS_SWITCH_REFUSAL,
  confirmStepFullAccess,
  type StepFullAccess,
} from './step-decisions';
import { PROJECT_BROWSER_REFUSAL } from './step-settings';
import type { WorkflowRunStore } from './store';
import type { SpecSnapshots } from './tasks';

type ChildSessions = Pick<
  SessionService,
  | 'createWithEffort'
  | 'folderBusyMessage'
  | 'setDecisionRoute'
  | 'setAgentStep'
>;

export type LaunchOptions = {
  launch?: NonNullable<WorkflowRun['launch']>;
  spec?: { path: string; hash: string };
  fullAccess?: boolean;
};

const FULL_ACCESS_WAIT =
  'Waiting for Full access to be confirmed on this session.';

const SESSION_CONTROL_REFUSAL =
  'Session control is off on this computer. Turn on Session control in Settings to let this step start sessions. No child session was started.';

const scrub = (text: string, length: number) =>
  filterResultText(text).slice(0, length);

const hasActiveWorkflow = (status: WorkflowRun['status']) =>
  status === 'pending' ||
  status === 'planning' ||
  status === 'implementing' ||
  status === 'checking' ||
  status === 'awaiting-human' ||
  status === 'fixing';

function runIdOf(execution: StepExecution, index: number): string {
  return deterministicId(
    `workflow-child:${execution.run.id}:${execution.step.id}:${index}`,
  );
}

export const PROMPT_WORKFLOW_NAME = 'prompt-session';
const PROMPT_WORKFLOW_BODY = 'exit 0';

function promptWorkflow(): WorkflowRun['workflow'] {
  const source = {
    scope: 'global' as const,
    path: 'builtin:' + PROMPT_WORKFLOW_NAME,
    contentHash: createHash('sha256')
      .update(PROMPT_WORKFLOW_BODY)
      .digest('hex'),
  };
  return resolvedWorkflowSchema.parse({
    name: PROMPT_WORKFLOW_NAME,
    description: 'Built in: runs one prompt and reports the reply.',
    source,
    notes: [],
    steps: [
      {
        name: 'reply-received',
        type: 'command',
        phase: 'pre-done',
        timeout: '1m',
        body: PROMPT_WORKFLOW_BODY,
        source,
        notes: [],
      },
    ],
  });
}

export function childReport(
  status: WorkflowChildReport['status'],
  summary: string,
): WorkflowChildReport {
  return {
    status,
    summary: scrub(summary, 2000),
    links: [],
    notes: [],
    outputs: {},
  };
}

export class ChildBrowserUnavailable extends Error {}
export class ChildSlotUnavailable extends Error {}

export class ChildRuns {
  private readonly starting = new Map<string, string>();

  constructor(
    private readonly ports: {
      workflows: WorkflowRunStore;
      store: Pick<SessionStore, 'get' | 'createdSessionId'>;
      sessions: ChildSessions;
      snapshots: SpecSnapshots;
      repository: (name: string) => Promise<string>;
      browser?: (
        provider: ResolvedWorkflowChildSession['provider'],
        directory: string,
        signal: AbortSignal,
      ) => Promise<string | null>;
      sessionControl?: () => boolean;
      fullAccess?: StepFullAccess;
      projectBrowser?: () => boolean;
      emit: (event: DesktopEvent) => void;
      advance: (runId: string) => Promise<void>;
      stop: (runId: string) => void;
      stopSetup: (sessionId: string) => void;
    },
  ) {}

  run(execution: StepExecution, index: number): WorkflowRun | undefined {
    return this.ports.workflows.getRun(runIdOf(execution, index));
  }

  createdSessionId(execution: StepExecution, index: number): string | null {
    return this.ports.store.createdSessionId(runIdOf(execution, index)) ?? null;
  }

  private tree(run: WorkflowRun): WorkflowRun[] {
    const path = [run];
    while (run.parent) {
      const parent = this.ports.workflows.getRun(run.parent.runId);
      if (!parent || path.some(item => item.id === parent.id)) break;
      path.push(parent);
      run = parent;
    }
    return path;
  }

  private hostCapacity(depth: number): string | null {
    const setting = Number(process.env.NESVO_MAX_CHILD_SESSIONS ?? 32);
    const ceiling = Number.isSafeInteger(setting) && setting >= 1 ? setting : 32;
    if (depth > ceiling) throw new Error('The computer child session limit is too low for this nesting depth.');
    const occupied = new Set([...this.ports.workflows.activeChildRunIds(), ...this.starting.keys()]);
    return occupied.size >= ceiling ? 'Waiting for a child session slot on this computer.' : null;
  }

  capacityWait(run: WorkflowRun): string | null {
    const path = this.tree(run);
    const root = path.at(-1)!;
    const limit = root.workflow.max_child_sessions;
    const host = this.hostCapacity(path.length);
    if (host || !limit) return host;
    if (path.length > limit)
      throw new Error(
        'The run tree child limit is too low for this nesting depth.',
      );
    const occupied = new Set<string>();
    const pending = [root];
    for (const parent of pending) {
      for (const child of this.ports.workflows.childRuns(parent.id)) {
        if (hasActiveWorkflow(child.status)) occupied.add(child.id);
        pending.push(child);
      }
    }
    for (const [id, rootId] of this.starting)
      if (rootId === root.id) occupied.add(id);
    return occupied.size >= limit
      ? 'Waiting for a child session slot in this run tree.'
      : null;
  }

  private async directory(
    run: WorkflowRun,
    definition: ResolvedWorkflowChildSession,
    templated: boolean,
  ): Promise<string> {
    const root = realpathSync(
      definition.repository
        ? await this.ports.repository(definition.repository)
        : run.directory,
    );
    let directory: string;
    try {
      directory = realpathSync(resolve(root, definition.directory ?? '.'));
      if (!statSync(directory).isDirectory()) throw new Error();
    } catch {
      throw new Error(
        'The child session folder does not exist or cannot be accessed.',
      );
    }
    const path = relative(root, directory);
    if (
      (definition.repository || templated) &&
      (isAbsolute(path) || path === '..' || path.startsWith('..' + sep))
    )
      throw new Error(
        'A child folder selected from items must stay inside the run folder or its tracked repository.',
      );
    const folders = run.workflow.child_limits?.folders;
    if (
      folders &&
      !folders.some(folder => inside(resolve(root, folder), directory))
    )
      throw new Error(
        childLimitMessage(
          'directory',
          definition.directory ?? '.',
          run.workflow.name,
        ),
      );
    return directory;
  }

  folderWait(
    execution: StepExecution,
    definition: ResolvedWorkflowChildSession,
  ): string | null {
    if (definition.worktree || definition.repository) return null;
    return this.ports.sessions.folderBusyMessage(
      resolve(execution.run.directory, definition.directory ?? '.'),
      definition.mode === 'read-only' ? 'read' : 'write',
    );
  }

  async start(
    execution: StepExecution,
    definition: ResolvedWorkflowChildSession,
    item: {
      index: number;
      title: string;
      prompt: string;
      directoryTemplated: boolean;
    },
    onStarting: () => void,
  ) {
    const runId = runIdOf(execution, item.index);
    const existing = this.ports.workflows.getRun(runId);
    if (existing) return { run: existing, warning: null };
    const { run, signal, step } = execution;
    const directory = await this.directory(
      run,
      definition,
      item.directoryTemplated,
    );
    if (definition.browser) {
      if (
        !this.ports.projectBrowser?.() &&
        (execution.definition.source.scope !== 'global' ||
          run.workflow.source.scope !== 'global')
      )
        throw new Error(`${PROJECT_BROWSER_REFUSAL} No child session was started.`);
      const unavailable = this.ports.browser
        ? await this.ports
            .browser(definition.provider, directory, signal)
            .catch(
              () => 'Browser access could not be checked on this computer.',
            )
        : 'Browser access is not available on this host.';
      signal.throwIfAborted();
      if (unavailable)
        throw new ChildBrowserUnavailable(unavailable);
    }
    return this.withSlot(run, runId, async () => {
      onStarting();
      const issues = await childModelIssues(definition, step.id, signal, true);
      const invalid = issues.find(issue => issue.severity === 'error');
      if (invalid) throw new Error(invalid.message);
      const workflow = definition.workflow
        ? resolveWorkflow(
            definition.workflow,
            await loadCatalog(directory, signal),
          )
        : promptWorkflow();
      if (definition.session_control && !this.ports.sessionControl?.())
        throw new Error(SESSION_CONTROL_REFUSAL);
      if (definition.mode === 'full-access' && !this.ports.fullAccess?.enabled())
        throw new Error(
          `${FULL_ACCESS_SWITCH_REFUSAL} No child session was started.`,
        );
      const child = await this.startPinned({
        run,
        signal,
        definition,
        item,
        directory,
        workflow,
        runId,
        stepId: step.id,
        maxDepth: execution.definition.max_depth,
        promptSkill: execution.definition.prompt_skill,
        skillDirectories: execution.skillDirectories,
        now: execution.now,
      });
      return {
        run: child,
        warning:
          issues[0]?.message ??
          (this.ports.workflows.getRun(child.id)?.awaitingFullAccess
            ? FULL_ACCESS_WAIT
            : null),
      };
    });
  }

  async withSlot<T>(
    run: WorkflowRun,
    runId: string,
    start: () => Promise<T>,
  ): Promise<T> {
    const reason = this.capacityWait(run);
    if (reason) throw new ChildSlotUnavailable(reason);
    this.starting.set(runId, this.tree(run).at(-1)!.id);
    try {
      return await start();
    } finally {
      this.starting.delete(runId);
    }
  }

  async startPinned({
    run,
    signal,
    definition,
    item,
    directory,
    workflow,
    runId,
    stepId,
    maxDepth: requestedDepth,
    promptSkill,
    skillDirectories,
    launchFingerprints,
    launch,
    spec,
    fullAccess,
    now: timestamp,
  }: {
    run: WorkflowRun;
    signal: AbortSignal;
    definition: ResolvedWorkflowChildSession;
    item: { index: number; title: string; prompt: string };
    directory: string;
    workflow: WorkflowRun['workflow'];
    runId: string;
    stepId: string | null;
    maxDepth?: number | undefined;
    promptSkill?: WorkflowRun['promptSkill'];
    skillDirectories?: readonly string[] | undefined;
    launchFingerprints?: WorkflowRun['launchFingerprints'];
    now: () => Date;
  } & LaunchOptions): Promise<WorkflowRun> {
    const existing = this.ports.workflows.getRun(runId);
    if (existing) return existing;
    const depth = (run.parent?.depth ?? 0) + 1;
    const maxDepth = Math.min(
      run.parent?.maxDepth ?? 8,
      requestedDepth ?? run.parent?.maxDepth ?? 2,
    );
    if (depth > maxDepth)
      throw new Error(`Nested workflow depth limit reached (${maxDepth}).`);
    const parent = run.sessionId && this.ports.store.get(run.sessionId);
    if (!parent) throw new Error('The parent session is unavailable.');
    return this.createRun({
      runId,
      parent,
      signal,
      definition,
      title: item.title,
      prompt: item.prompt,
      directory,
      workflow,
      launchFingerprints,
      promptSkill,
      skillDirectories,
      launch,
      spec,
      fullAccess,
      now: timestamp,
      sessionControl: stepId === null,
      specPath: run.specPath,
      gate: { provider: run.gateProvider, model: run.gateModel },
      decisions: run.workflow.decisions,
      link: { runId: run.id, stepId, index: item.index, depth, maxDepth },
      isStopped: () => this.ports.workflows.getRun(run.id)?.status === 'stopped',
    });
  }

  async startLaunched({
    launcher,
    signal,
    definition,
    title,
    prompt,
    directory,
    workflow,
    runId,
    launchFingerprints,
    spec,
    fullAccess,
    now,
  }: {
    launcher: Session;
    signal: AbortSignal;
    definition: ResolvedWorkflowChildSession;
    title: string;
    prompt: string;
    directory: string;
    workflow: WorkflowRun['workflow'];
    runId: string;
    launchFingerprints?: WorkflowRun['launchFingerprints'];
    now: () => Date;
  } & Omit<LaunchOptions, 'launch'>): Promise<WorkflowRun> {
    const existing = this.ports.workflows.getRun(runId);
    if (existing) return existing;
    const reason = this.hostCapacity(1);
    if (reason) throw new ChildSlotUnavailable(reason);
    this.starting.set(runId, runId);
    try {
      return await this.createRun({
      runId,
      parent: launcher,
      signal,
      definition,
      title,
      prompt,
      directory,
      workflow,
      launchFingerprints,
      launch: { sessionId: launcher.id },
      spec,
      fullAccess,
      now,
      sessionControl: true,
      specPath: directory,
      gate: { provider: definition.provider, model: definition.model },
    });
    } finally { this.starting.delete(runId); }
  }

  private async createRun({
    runId,
    parent,
    signal,
    definition,
    title,
    prompt,
    directory,
    workflow,
    launchFingerprints,
    promptSkill,
    skillDirectories,
    launch,
    spec,
    fullAccess,
    now: timestamp,
    sessionControl,
    specPath,
    gate,
    decisions,
    link,
    isStopped,
  }: {
    runId: string;
    parent: Session;
    signal: AbortSignal;
    definition: ResolvedWorkflowChildSession;
    title: string;
    prompt: string;
    directory: string;
    workflow: WorkflowRun['workflow'];
    launchFingerprints?: WorkflowRun['launchFingerprints'];
    promptSkill?: WorkflowRun['promptSkill'];
    skillDirectories?: readonly string[] | undefined;
    now: () => Date;
    sessionControl: boolean;
    specPath: string;
    gate: { provider: WorkflowRun['gateProvider']; model: string };
    decisions?: WorkflowRun['workflow']['decisions'];
    link?: NonNullable<WorkflowRun['parent']>;
    isStopped?: () => boolean;
  } & LaunchOptions): Promise<WorkflowRun> {
    const wantsFull = !!fullAccess || definition.mode === 'full-access';
    const { projectRoot } = await resolveWriteRoots(directory, signal);
    signal.throwIfAborted();
    const session = await this.ports.sessions.createWithEffort(
      createSessionSchema.parse({
        requestId: runId,
        title,
        provider: definition.provider,
        model: definition.model,
        effort: definition.effort,
        mode: wantsFull ? 'read-only' : definition.mode,
        directory,
        ...(definition.worktree ? { isolation: { kind: 'worktree' } } : {}),
        ...(definition.browser ? { browser: true } : {}),
        ...(parent.groupId ? { groupId: parent.groupId } : {}),
      }),
      signal,
      parent.id,
    );
    if (decisions) this.ports.sessions.setDecisionRoute(session.id, decisions);
    const agentStep =
      definition.session_control ||
      definition.mcp ||
      definition.hooks !== undefined ||
      !!skillDirectories?.length;
    if (agentStep)
      this.ports.sessions.setAgentStep(session.id, {
        ...(definition.mcp ? { mcp: definition.mcp } : {}),
        hooks: definition.hooks ?? true,
        ...(definition.session_control ? { sessionControl: true } : {}),
        ...(skillDirectories?.length
          ? { skillDirectories: [...skillDirectories] }
          : {}),
      });
    const now = timestamp().toISOString();
    const stopped = signal.aborted || isStopped?.() === true;
    const child: WorkflowRun = {
      id: runId,
      revision: 1,
      workflow,
      ...(launchFingerprints ? { launchFingerprints } : {}),
      ...(sessionControl || definition.session_control
        ? { sessionControl: true as const }
        : {}),
      ...(definition.session_control ? { delegation: true as const } : {}),
      ...(launch ? { launch } : {}),
      specPath: spec?.path ?? specPath,
      specHash:
        spec?.hash ?? createHash('sha256').update(prompt).digest('hex'),
      specTitle: title,
      ...(promptSkill ? { promptSkill } : {}),
      sessionId: session.id,
      ...(link ? { parent: link } : {}),
      directory: session.directory,
      projectRoot,
      isolation: session.worktree
        ? {
            worktree: session.directory,
            branch: session.worktree.branch,
            base: session.worktree.base,
          }
        : null,
      gateProvider: gate.provider,
      gateModel: gate.model,
      status: stopped ? 'stopped' : 'pending',
      ...(wantsFull && !stopped
        ? { awaitingFullAccess: true as const }
        : {}),
      phase: null,
      currentStepIndex: null,
      attention: null,
      createdAt: now,
      updatedAt: now,
      finishedAt: stopped ? now : null,
    };
    this.ports.snapshots.write(runId, prompt);
    this.ports.workflows.transact(() => {
      if (
        !this.ports.workflows.insertRun(child) ||
        !this.ports.workflows.linkSession(session.id, runId, null)
      )
        throw new Error('Could not link the child workflow to its session.');
    });
    this.ports.emit({ type: 'workflow-run-changed', run: child });
    if (child.awaitingFullAccess && link?.stepId && this.ports.fullAccess?.enabled()) {
      const current = () => {
        const saved = this.ports.workflows.getRun(runId);
        return saved?.revision === child.revision && saved.awaitingFullAccess === true;
      };
      const parent = this.ports.workflows.getRun(link.runId);
      const allowed = await confirmStepFullAccess({
        category: 'step-full-access',
        scope: {
          runId,
          workflow: parent?.workflow.name ?? workflow.name,
          step: title,
          stepId: link.stepId,
          sessionId: session.id,
          directory: session.directory,
        },
        risk: 'high',
      }, () => this.ports.fullAccess!.allow(session.id, signal, current))
        .catch(() => false);
      if (allowed && current() && !signal.aborted) {
        const ready = { ...child, revision: child.revision + 1, updatedAt: new Date().toISOString() };
        delete ready.awaitingFullAccess;
        if (this.ports.workflows.replaceRun(ready, child.revision)) {
          this.ports.emit({ type: 'workflow-run-changed', run: ready });
          void this.ports.advance(runId).catch(() => undefined);
          return ready;
        }
      }
      return this.ports.workflows.getRun(runId) ?? child;
    }
    if (stopped) this.ports.stopSetup(session.id);
    else if (!child.awaitingFullAccess)
      void this.ports.advance(runId).catch(() => undefined);
    return child;
  }

  report(run: WorkflowRun): WorkflowChildReport | null {
    const status = run.status;
    if (hasActiveWorkflow(status)) return null;
    const session = run.sessionId
      ? this.ports.store.get(run.sessionId)
      : undefined;
    const requestIds = new Set(
      session?.messages
        .filter(
          message =>
            message.author === 'operator' && message.origin === 'workflow',
        )
        .map(message => message.runId),
    );
    const reply = session?.messages.findLast(
      message =>
        message.author === 'agent' &&
        message.state === 'completed' &&
        requestIds.has(message.runId),
    )?.body;
    const results = [
      ...new Map(
        this.ports.workflows
          .stepsForRun(run.id)
          .map(step => [step.index, step.result] as const),
      ).values(),
    ].filter(result => result !== null);
    const report = childReport(
      status,
      run.attention ?? reply ?? `Workflow ${status}.`,
    );
    report.notes = (run.workflow.name === PROMPT_WORKFLOW_NAME ? [] : results)
      .flatMap(result =>
        result.summary ? [scrub(`${result.name}: ${result.summary}`, 800)] : [],
      )
      .slice(-8);
    report.outputs = Object.fromEntries(
      Object.entries(
        Object.assign({}, ...results.map(result => result.outputs)),
      )
        .slice(0, 8)
        .map(([key, value]) => [key, scrub(String(value), 1000)]),
    );
    const prs = new Set<string>();
    for (const value of results.map(result => result.outputs.pr)) {
      const reference = value ? parsePullRequestUrl(value) : null;
      if (reference)
        prs.add(
          'https://github.com/' +
            reference.repository.toLowerCase() +
            '/pull/' +
            reference.number,
        );
    }
    delete report.outputs.pr;
    const linked = session?.pullRequest;
    if (linked)
      prs.add(
        'https://github.com/' +
          linked.repository.toLowerCase() +
          '/pull/' +
          linked.number,
      );
    if (prs.size === 1) report.pr = [...prs][0]!;
    const mentions = [
      ...(session?.pullRequest ? [session.pullRequest] : []),
      ...findPullRequestUrls(
        [
          reply ?? '',
          ...results.flatMap(result => Object.values(result.outputs)),
        ].join('\n'),
      ),
    ];
    report.links = [
      ...new Set(
        mentions.map(
          pr => `https://github.com/${pr.repository}/pull/${pr.number}`,
        ),
      ),
    ].slice(0, 8);
    return report;
  }

  stop(run: WorkflowRun): void {
    this.ports.stop(run.id);
    if (run.sessionId) this.ports.stopSetup(run.sessionId);
  }

  stopChildren(runId: string): void {
    for (const child of this.ports.workflows.childRuns(runId))
      if (hasActiveWorkflow(child.status) || child.status === 'needs-attention')
        this.stop(child);
  }

  recoverStopped(): void {
    for (const id of this.ports.workflows.unfinishedRunIds()) {
      const child = this.ports.workflows.getRun(id);
      if (!child?.parent) continue;
      let parent: WorkflowRun['parent'] = child.parent;
      for (let depth = child.parent.depth; depth > 0 && parent; depth--) {
        const run = this.ports.workflows.getRun(parent.runId);
        if (run?.status === 'stopped') {
          this.stop(child);
          break;
        }
        parent = run?.parent;
      }
    }
  }
}
