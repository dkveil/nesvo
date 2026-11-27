import {
  ALLOW_WORKFLOW_LAUNCH_ALWAYS,
  ALLOW_WORKFLOW_LAUNCH_ONCE,
  isWritableSessionMode,
  matchingWorkflowLaunchEntry,
  resolvedWorkflowChildSessionSchema,
  type CoordinatorPolicy,
  type DefinitionCatalog,
  type DesktopEvent,
  type Provider,
  type ResolvedWorkflow,
  type RuleInboxItem,
  type Session,
  type SessionControlEvent,
  type SessionControlToolInput,
  type SessionMode,
  type WorkflowLaunchPolicy,
  type WorkflowLaunchRequest,
  type WorkflowRun,
} from '@nesvo/contracts';
import { createHash } from 'node:crypto';
import { realpathSync, statSync } from 'node:fs';
import { basename, isAbsolute, resolve } from 'node:path';
import type { InboxBinding, InboxItemStore } from '../inbox-rules/store';
import { ControlRefusal } from '../session-control/types';
import { SessionError } from '../sessions/session-error';
import type { ChildRuns } from './child-runs';
import {
  inside,
  loadCatalog,
  loadSpec,
  pathKey,
  resolveWorkflow,
} from './definitions';
import {
  launchRisk,
  type LaunchDecisionResolver,
} from './launch-decisions';
import { deterministicId } from './runner';
import type { WorkflowRunStore } from './store';

type Launch = Extract<InboxBinding, { kind: 'workflow-launch' }>;
type LaunchInput = SessionControlToolInput<'session_start_workflow'>;

export type LaunchSettlement = {
  approved: boolean;
  always: boolean;
  note: string | null;
};

type LaunchEvent = {
  sessionId: string;
  type: Extract<
    SessionControlEvent['type'],
    'workflow-started' | 'workflow-declined'
  >;
  summary: string;
  detail: string | null;
  workflow: NonNullable<SessionControlEvent['workflow']>;
  key: string;
};

const LAUNCH_POLICY_SETTING =
  'Settings › Session control › Workflow launches (nesvo config get launch-policy workflows)';
const CASE_SENSITIVE_FOLDERS = process.platform === 'linux';

const fingerprint = (workflow: ResolvedWorkflow): string =>
  createHash('sha256')
    .update(
      JSON.stringify([
        workflow.name,
        workflow.source.scope,
        workflow.source.contentHash,
        workflow.steps.map(step => [
          step.name,
          step.source.scope,
          step.source.contentHash,
          step.gateRules,
        ]),
      ]),
    )
    .digest('hex');

export function workflowLaunchFingerprints(
  workflow: ResolvedWorkflow,
  catalog: DefinitionCatalog,
): WorkflowRun['launchFingerprints'] {
  if (!workflow.launches?.length) return undefined;
  const allowed = new Set(workflow.launches);
  return Object.fromEntries(
    catalog.workflows
      .filter(candidate => allowed.has(candidate.name))
      .map(candidate => [candidate.name, fingerprint(candidate)]),
  );
}

const invalid = (message: string) =>
  new SessionError('invalid-request', message);
const forbidden = (message: string) =>
  new ControlRefusal('forbidden-by-policy', message);

const overlaps = (left: string, right: string) =>
  inside(pathKey(left), pathKey(right)) ||
  inside(pathKey(right), pathKey(left));

export class WorkflowOrchestrator {
  constructor(
    private readonly ports: {
      children: ChildRuns;
      runs: WorkflowRunStore;
      inbox: InboxItemStore;
      policy: () => CoordinatorPolicy;
      workLaptopMode: boolean;
      modeRefusal: (mode: WorkflowLaunchRequest['mode']) => string | null;
      withSlot: (
        session: Session,
        start: () => Promise<WorkflowRun>,
      ) => Promise<WorkflowRun>;
      launchPolicy: () => WorkflowLaunchPolicy;
      decide: LaunchDecisionResolver;
      admit: (itemId: string, note: string) => Promise<RuleInboxItem>;
      remember: (request: WorkflowLaunchRequest, key: string) => Promise<void>;
      repository: (name: string) => Promise<string>;
      fullAccess: (
        provider: Provider,
        signal: AbortSignal,
      ) => Promise<string | null>;
      confirmFullAccess: (run: WorkflowRun) => Promise<void>;
      event: (parentId: string, event: LaunchEvent) => void;
      session: (id: string) => Session | undefined;
      emit: (event: DesktopEvent) => void;
      signal: AbortSignal;
    },
  ) {}

  async request(
    session: Session,
    input: LaunchInput,
    actionId: string,
    signal: AbortSignal,
  ) {
    const parent = this.authorRun(session);
    const runId = deterministicId('workflow-launch:' + actionId);
    const existing = this.ports.runs.getRun(runId);
    if (existing)
      return { status: 'started', runId, sessionId: existing.sessionId };
    const requestId = deterministicId('workflow-launch-request:' + actionId);
    const request = this.ports.inbox.get(requestId);
    if (request?.item.binding === 'workflow-launch')
      return this.receipt(request.item);
    const { binding, workflow, catalog, task } = await this.prepare(
      session,
      parent,
      input,
      signal,
    );
    signal.throwIfAborted();
    if (parent) this.authorRun(session, parent.id);
    const launch = this.launchRequest(binding);
    if (this.direct(parent, binding, workflow, catalog)) {
      const run = await this.start(
        runId,
        session,
        parent,
        binding,
        workflow,
        catalog,
        task,
        signal,
      );
      return { status: 'started', runId, sessionId: run.sessionId };
    }
    const item = this.item(requestId, session, binding, task);
    this.ports.inbox.insert({ item, binding }, 'workflow-launch:' + actionId);
    this.ports.emit({ type: 'inbox-item-changed', item });
    if (
      this.ports.decide({
        category: 'workflow-launch',
        requestId,
        scope: { sessionId: session.id, ...launch },
        risk: launchRisk(launch.mode),
      }) === 'allow'
    )
      return this.receipt(
        await this.ports.admit(
          requestId,
          'Admitted by the launch decision setting of this computer.',
        ),
      );
    return {
      status: 'pending',
      requestId,
      message: `The launch policy does not allow ${launch.workflow} in ${launch.folder} with ${launch.mode}, so the computer owner decides this launch in the Inbox. events_wait reports the decision. The owner can allow it for good in ${LAUNCH_POLICY_SETTING}.`,
    };
  }

  async settle(
    item: RuleInboxItem,
    recorded: Launch,
    decision: LaunchSettlement,
  ): Promise<string> {
    const session = item.sessionId && this.ports.session(item.sessionId);
    if (!session) throw invalid('The requesting session is unavailable.');
    const workflowEvent = {
      runId: null,
      name: recorded.input.workflow,
      status: null,
      step: null,
      state: null,
    };
    if (!decision.approved) {
      this.ports.event(session.id, {
        sessionId: session.id,
        type: 'workflow-declined',
        summary: `The owner declined to start workflow ${recorded.input.workflow}.`,
        detail: decision.note,
        workflow: workflowEvent,
        key: `workflow-launch:${item.id}:declined`,
      });
      return 'Workflow launch declined.';
    }
    const parent = recorded.parentRunId
      ? this.authorRun(session, recorded.parentRunId)
      : null;
    if (!parent) this.requireEnabled();
    const signal = this.ports.signal;
    if (
      parent &&
      !recorded.input.directory &&
      !recorded.input.repository &&
      pathKey(realpathSync(parent.directory)) !== pathKey(recorded.directory)
    )
      throw invalid(
        'The requesting workflow folder changed. Ask for a fresh launch.',
      );
    const catalog = await loadCatalog(recorded.directory, signal);
    const workflow = this.resolve(recorded.input.workflow, catalog);
    if (fingerprint(workflow) !== recorded.fingerprint)
      throw invalid('The workflow definition changed. Ask for a fresh launch.');
    const binding: Launch = recorded.mode
      ? recorded
      : { ...recorded, mode: workflow.mode ?? 'read-only' };
    const launch = this.launchRequest(binding);
    this.requireLaunchPolicy(binding, parent);
    this.requireIsolation(session, binding);
    const task = await this.task(binding.input, binding.directory, signal);
    if ((task.spec?.hash ?? null) !== (binding.specHash ?? null))
      throw invalid('The task spec changed. Ask for a fresh launch.');
    if (launch.mode === 'full-access') await this.requireFullAccess(binding);
    let remembered = '';
    if (decision.always) {
      try {
        await this.ports.remember(launch, item.id);
        remembered = ' The launch policy now allows it.';
      } catch (error) {
        remembered = ` The launch policy was not changed: ${error instanceof Error ? error.message : 'unknown error'}`;
      }
    }
    const run = await this.start(
      deterministicId('approved-workflow-launch:' + item.id),
      session,
      parent,
      binding,
      workflow,
      catalog,
      task,
      signal,
    );
    this.ports.event(session.id, {
      sessionId: run.sessionId ?? session.id,
      type: 'workflow-started',
      summary: `Workflow ${launch.workflow} was admitted and started.`,
      detail: null,
      workflow: { ...workflowEvent, runId: run.id, status: run.status },
      key: `workflow-launch:${item.id}:started`,
    });
    return ('Workflow started.' + remembered).slice(0, 1000);
  }

  async releaseAllowed(): Promise<void> {
    for (const { item, binding } of this.ports.inbox.pending()) {
      if (
        binding.kind !== 'workflow-launch' ||
        !binding.mode ||
        this.ports.signal.aborted ||
        !matchingWorkflowLaunchEntry(
          this.ports.launchPolicy(),
          this.launchRequest(binding),
          CASE_SENSITIVE_FOLDERS,
        )
      )
        continue;
      await this.ports
        .admit(item.id, 'Admitted by the launch policy.')
        .catch(() => undefined);
    }
  }

  private receipt(item: RuleInboxItem) {
    const run =
      item.status === 'approved'
        ? this.ports.runs.getRun(
            deterministicId('approved-workflow-launch:' + item.id),
          )
        : undefined;
    return run
      ? { status: 'started', runId: run.id, sessionId: run.sessionId }
      : {
          status: item.status,
          requestId: item.id,
          ...(item.outcome ? { message: item.outcome } : {}),
        };
  }

  private launchRequest(binding: Launch): WorkflowLaunchRequest {
    return {
      workflow: binding.input.workflow,
      folder: binding.directory,
      mode: binding.mode ?? 'read-only',
    };
  }

  private direct(
    parent: WorkflowRun | null,
    binding: Launch,
    workflow: ResolvedWorkflow,
    catalog: DefinitionCatalog,
  ): boolean {
    const launch = this.launchRequest(binding);
    if (
      matchingWorkflowLaunchEntry(
        this.ports.launchPolicy(),
        launch,
        CASE_SENSITIVE_FOLDERS,
      )
    )
      return true;
    if (!parent || launch.mode === 'full-access') return false;
    const current = catalog.workflows.find(
      candidate => candidate.name === parent.workflow.name,
    );
    return (
      !!current &&
      pathKey(realpathSync(parent.directory)) === pathKey(binding.directory) &&
      fingerprint(current) === fingerprint(parent.workflow) &&
      !!parent.workflow.launches?.includes(workflow.name) &&
      parent.launchFingerprints?.[workflow.name] === binding.fingerprint &&
      this.ports.policy().childModes.includes(launch.mode)
    );
  }

  private item(
    id: string,
    session: Session,
    binding: Launch,
    { prompt, title }: { prompt: string; title: string },
  ): RuleInboxItem {
    const { directory, provider, model, input } = binding;
    const mode = binding.mode ?? 'read-only';
    const own = pathKey(realpathSync(session.directory)) === pathKey(directory);
    return {
      id,
      binding: 'workflow-launch',
      action: 'hold',
      trigger: 'workflow-step',
      subject:
        (binding.parentRunId ? 'Start child workflow ' : 'Start workflow ') +
        input.workflow +
        (title === input.workflow ? '' : ': ' + title),
      sessionId: session.id,
      sessionTitle: session.title,
      parentId: session.parentId,
      route: 'inbox',
      status: 'pending',
      options: [ALLOW_WORKFLOW_LAUNCH_ONCE, ALLOW_WORKFLOW_LAUNCH_ALWAYS],
      presentation: {
        show: [],
        command: null,
        diff: null,
        pullRequest: null,
        plan: null,
        report: null,
        text: `${provider} · ${model} · ${mode}${input.worktree ? ' · Git worktree' : ''}\nFolder · ${(own && basename(directory)) || directory}\n${prompt.slice(0, 360)}`.slice(
          0,
          1000,
        ),
      },
      rule: {
        name: 'workflow-launch',
        scope: 'global',
        description:
          'This launch is outside the workflow launch policy. Always allow saves this workflow, folder and mode to the policy.',
      },
      note: null,
      answer: null,
      outcome: null,
      decidedVia: null,
      createdAt: new Date().toISOString(),
      decidedAt: null,
    };
  }

  private async prepare(
    session: Session,
    parent: WorkflowRun | null,
    input: LaunchInput,
    signal: AbortSignal,
  ) {
    const policy = this.requireEnabled();
    const provider = input.provider ?? session.provider;
    const model =
      input.model ??
      (provider === session.provider ? session.model : 'default');
    if (!policy.providers.includes(provider))
      throw forbidden(
        `The coordinator policy does not allow ${provider} sessions. The owner changes it in Settings › Session control › Providers.`,
      );
    if (policy.models.length && !policy.models.includes(model))
      throw forbidden(
        `The coordinator policy allows only these models: ${policy.models.join(', ')}. The owner changes it in Settings › Session control › Models.`,
      );
    const directory = await this.directory(session, parent, input);
    const catalog = await loadCatalog(directory, signal);
    const workflow = this.resolve(input.workflow, catalog);
    const mode = input.mode ?? workflow.mode ?? 'read-only';
    const task = await this.task(input, directory, signal);
    const binding: Launch = {
      kind: 'workflow-launch',
      parentRunId: parent?.id ?? null,
      directory,
      fingerprint: fingerprint(workflow),
      provider,
      model,
      mode,
      ...(input.effort ? { effort: input.effort } : {}),
      ...(task.spec ? { specHash: task.spec.hash } : {}),
      input,
    };
    this.requireLaunchPolicy(binding, parent);
    this.requireIsolation(session, binding);
    this.definition(binding, task.title);
    if (mode === 'full-access') await this.requireFullAccess(binding);
    return { binding, workflow, catalog, task };
  }

  private requireLaunchPolicy(binding: Launch, parent: WorkflowRun | null) {
    const policy = this.requireEnabled();
    const mode = binding.mode ?? 'read-only';
    const reason = this.ports.modeRefusal(mode);
    if (reason) throw forbidden(reason);
    if (!policy.providers.includes(binding.provider))
      throw forbidden('The coordinator policy does not allow this provider.');
    if (policy.models.length && !policy.models.includes(binding.model))
      throw forbidden('The coordinator policy does not allow this model.');
    if (
      (mode !== 'full-access' || this.ports.workLaptopMode) &&
      !policy.childModes.includes(mode)
    )
      throw forbidden(
        'The coordinator policy does not allow the ' +
          mode +
          ' mode for child sessions.',
      );
    if (parent?.launch && (!policy.nested || (parent.parent?.depth ?? 0) >= 1))
      throw forbidden(
        'The coordinator policy does not allow another nested workflow.',
      );
  }

  private requireIsolation(session: Session, binding: Launch) {
    if (binding.input.worktree && !this.ports.policy().worktrees)
      throw forbidden(
        'The coordinator policy does not allow creating worktrees. The owner changes it in Settings › Session control › Create worktrees.',
      );
    if (
      isWritableSessionMode(binding.mode ?? 'read-only') &&
      !binding.input.worktree &&
      overlaps(realpathSync(session.directory), binding.directory)
    )
      throw invalid(
        'A writable workflow in the folder of the requesting session needs worktree: true, so it does not write under a running turn.',
      );
  }

  private async requireFullAccess(binding: Launch) {
    const refusal = await this.ports.fullAccess(
      binding.provider,
      this.ports.signal,
    );
    if (refusal) throw forbidden(refusal);
  }

  private async directory(
    session: Session,
    parent: WorkflowRun | null,
    input: LaunchInput,
  ): Promise<string> {
    try {
      const requested = input.repository
        ? await this.ports.repository(input.repository)
        : input.directory
          ? isAbsolute(input.directory)
            ? input.directory
            : resolve(session.directory, input.directory)
          : (parent?.directory ?? session.directory);
      const directory = realpathSync(requested);
      if (!statSync(directory).isDirectory()) throw new Error();
      return directory;
    } catch (error) {
      throw invalid(
        input.repository && error instanceof Error && error.message
          ? error.message
          : 'The workflow folder does not exist or cannot be accessed.',
      );
    }
  }

  private async task(
    input: LaunchInput,
    directory: string,
    signal: AbortSignal,
  ) {
    if (!input.spec)
      return {
        prompt: input.prompt ?? '',
        title: input.title ?? input.workflow,
        spec: undefined,
      };
    try {
      const loaded = await loadSpec(
        isAbsolute(input.spec) ? input.spec : resolve(directory, input.spec),
        directory,
        signal,
      );
      return {
        prompt: loaded.spec.body,
        title: (input.title ?? loaded.spec.title ?? input.workflow).slice(
          0,
          100,
        ),
        spec: { path: loaded.source.path, hash: loaded.source.contentHash },
      };
    } catch (error) {
      throw invalid(
        error instanceof Error && error.message
          ? error.message.slice(0, 400)
          : 'The task spec could not be read.',
      );
    }
  }

  private requireEnabled(): CoordinatorPolicy {
    const policy = this.ports.policy();
    if (!policy.enabled)
      throw new ControlRefusal(
        'disabled',
        'Session control is turned off on this computer. The owner turns it on in Settings › Session control.',
      );
    return policy;
  }

  private authorRun(session: Session, expectedId?: string): WorkflowRun | null {
    if (!session.workflowRunId && !expectedId) return null;
    const run =
      session.workflowRunId && this.ports.runs.getRun(session.workflowRunId);
    if (
      !run ||
      !run.sessionControl ||
      run.sessionId !== session.id ||
      (expectedId && run.id !== expectedId) ||
      run.status === 'stopped' ||
      run.status === 'interrupted'
    )
      throw invalid('The requesting workflow is unavailable.');
    this.requireEnabled();
    return run;
  }

  private resolve(name: string, catalog: DefinitionCatalog) {
    try {
      return resolveWorkflow(name, catalog);
    } catch {
      throw invalid('The workflow is unavailable or invalid.');
    }
  }

  private definition(binding: Launch, title: string) {
    const { provider, model, input } = binding;
    const mode: SessionMode = binding.mode ?? 'read-only';
    const definition = resolvedWorkflowChildSessionSchema.safeParse({
      workflow: input.workflow,
      provider,
      model,
      ...(binding.effort ? { effort: binding.effort } : {}),
      mode: mode === 'full-access' ? 'read-only' : mode,
      title,
      worktree: input.worktree,
    });
    if (!definition.success)
      throw invalid(
        `${provider} does not support this model or the ${mode} permission mode.`,
      );
    return definition.data;
  }

  private async start(
    id: string,
    session: Session,
    parent: WorkflowRun | null,
    binding: Launch,
    workflow: ResolvedWorkflow,
    catalog: DefinitionCatalog,
    task: Awaited<ReturnType<WorkflowOrchestrator['task']>>,
    signal: AbortSignal,
  ): Promise<WorkflowRun> {
    const existing = this.ports.runs.getRun(id);
    if (existing) return existing;
    this.requireLaunchPolicy(binding, parent);
    const definition = this.definition(binding, task.title);
    const options = {
      signal,
      definition,
      directory: binding.directory,
      workflow,
      launchFingerprints: workflowLaunchFingerprints(workflow, catalog),
      runId: id,
      spec: task.spec,
      fullAccess: binding.mode === 'full-access',
      now: () => new Date(),
    };
    let run: WorkflowRun;
    try {
      if (parent) {
        const current =
          parent.sessionId && this.ports.session(parent.sessionId);
        if (!current) throw invalid('The requesting session is unavailable.');
        this.authorRun(current, parent.id);
        run = await this.ports.withSlot(session, () =>
          this.ports.children.withSlot(parent, id, () =>
            this.ports.children.startPinned({
              ...options,
              run: parent,
              item: { index: 0, title: task.title, prompt: task.prompt },
              stepId: null,
              launch: { sessionId: session.id },
            }),
          ),
        );
      } else
        run = await this.ports.withSlot(session, () =>
          this.ports.children.startLaunched({
            ...options,
            launcher: session,
            title: task.title,
            prompt: task.prompt,
          }),
        );
    } catch (error) {
      if (error instanceof SessionError) throw error;
      throw invalid(
        error instanceof Error
          ? error.message
          : 'The workflow could not start.',
      );
    }
    if (run.awaitingFullAccess)
      await this.ports.confirmFullAccess(run).catch(() => undefined);
    return this.ports.runs.getRun(run.id) ?? run;
  }
}
