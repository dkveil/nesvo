import {
  resolvedWorkflowChildSessionSchema,
  type CoordinatorPolicy,
  type DefinitionCatalog,
  type DesktopEvent,
  type ResolvedWorkflow,
  type RuleInboxItem,
  type Session,
  type SessionControlToolInput,
  type WorkflowRun,
} from '@nesvo/contracts';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { basename } from 'node:path';
import type { InboxBinding, InboxItemStore } from '../inbox-rules/store';
import { SessionError } from '../sessions/session-error';
import type { ChildRuns } from './child-runs';
import { loadCatalog, pathKey, resolveWorkflow } from './definitions';
import { deterministicId } from './runner';
import type { WorkflowRunStore } from './store';

type Launch = Extract<InboxBinding, { kind: 'workflow-launch' }>;
type LaunchInput = SessionControlToolInput<'session_start_workflow'>;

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

export class WorkflowOrchestrator {
  constructor(
    private readonly ports: {
      children: ChildRuns;
      runs: WorkflowRunStore;
      inbox: InboxItemStore;
      policy: () => CoordinatorPolicy;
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
    const parent = this.parent(session);
    const runId = deterministicId('workflow-launch:' + actionId);
    const existing = this.ports.runs.getRun(runId);
    if (existing)
      return { status: 'started', runId, sessionId: existing.sessionId };
    const requestId = deterministicId('workflow-launch-request:' + actionId);
    const request = this.ports.inbox.get(requestId);
    if (request) return { status: request.item.status, requestId };
    const directory = realpathSync(parent.directory);
    const catalog = await loadCatalog(directory, signal);
    const workflow = this.resolve(input.workflow, catalog);
    const current = catalog.workflows.find(
      candidate => candidate.name === parent.workflow.name,
    );
    const binding: Launch = {
      kind: 'workflow-launch',
      parentRunId: parent.id,
      directory,
      fingerprint: fingerprint(workflow),
      provider: session.provider,
      model: session.model,
      input,
    };
    const definition = this.definition(binding, workflow);
    signal.throwIfAborted();
    this.parent(session, parent.id);
    if (
      current &&
      fingerprint(current) === fingerprint(parent.workflow) &&
      parent.workflow.launches?.includes(input.workflow) &&
      parent.launchFingerprints?.[input.workflow] === binding.fingerprint
    ) {
      const child = await this.start(
        runId,
        parent,
        binding,
        workflow,
        catalog,
        definition,
        signal,
      );
      return { status: 'started', runId, sessionId: child.sessionId };
    }
    const item: RuleInboxItem = {
      id: requestId,
      binding: 'workflow-launch',
      action: 'hold',
      trigger: 'workflow-step',
      subject: 'Start child workflow ' + input.workflow,
      sessionId: session.id,
      sessionTitle: session.title,
      parentId: session.parentId,
      route: 'inbox',
      status: 'pending',
      options: [],
      presentation: {
        show: [],
        command: null,
        diff: null,
        pullRequest: null,
        plan: null,
        report: null,
        text: `${definition.provider} · ${definition.model} · ${definition.mode}${definition.worktree ? ' · Git worktree' : ''}\nFolder · ${basename(directory) || directory}\n${input.prompt.slice(0, 360)}`.slice(
          0,
          1000,
        ),
      },
      rule: {
        name: 'workflow-launch',
        scope: 'global',
        description: 'Approval for this exact child workflow request.',
      },
      note: null,
      answer: null,
      outcome: null,
      decidedVia: null,
      createdAt: new Date().toISOString(),
      decidedAt: null,
    };
    this.ports.inbox.insert({ item, binding }, 'workflow-launch:' + actionId);
    this.ports.emit({ type: 'inbox-item-changed', item });
    return { status: 'pending', requestId };
  }

  async approve(item: RuleInboxItem, binding: Launch): Promise<void> {
    const session = item.sessionId && this.ports.session(item.sessionId);
    if (!session) throw invalid('The requesting session is unavailable.');
    const run = this.parent(session, binding.parentRunId);
    const signal = this.ports.signal;
    if (pathKey(realpathSync(run.directory)) !== pathKey(binding.directory))
      throw invalid(
        'The requesting workflow folder changed. Ask for a fresh launch.',
      );
    const catalog = await loadCatalog(binding.directory, signal);
    const workflow = this.resolve(binding.input.workflow, catalog);
    if (fingerprint(workflow) !== binding.fingerprint)
      throw invalid(
        'The child workflow definition changed. Ask for a fresh launch.',
      );
    const definition = this.definition(binding, workflow);
    await this.start(
      deterministicId('approved-workflow-launch:' + item.id),
      run,
      binding,
      workflow,
      catalog,
      definition,
      signal,
    );
  }

  private parent(session: Session, expectedId?: string): WorkflowRun {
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
    if (!this.ports.policy().enabled)
      throw invalid('Session control is turned off on this computer.');
    return run;
  }

  private resolve(name: string, catalog: DefinitionCatalog) {
    try {
      return resolveWorkflow(name, catalog);
    } catch {
      throw invalid('The child workflow is unavailable or invalid.');
    }
  }

  private definition(binding: Launch, workflow: ResolvedWorkflow) {
    const policy = this.ports.policy();
    const mode = workflow.mode ?? 'read-only';
    const { provider, model, input } = binding;
    if (
      !policy.enabled ||
      !policy.providers.includes(provider) ||
      !policy.childModes.includes(mode) ||
      (policy.models.length && !policy.models.includes(model))
    )
      throw invalid(
        'The coordinator policy disallows the child provider, model or mode.',
      );
    if (
      (input.worktree && !policy.worktrees) ||
      (mode !== 'read-only' && !input.worktree)
    )
      throw invalid('A writable child workflow needs an enabled Git worktree.');
    const definition = resolvedWorkflowChildSessionSchema.safeParse({
      workflow: input.workflow,
      provider,
      model,
      mode,
      title: input.title ?? input.workflow,
      worktree: input.worktree,
    });
    if (!definition.success)
      throw invalid(
        'The child workflow mode is unavailable for this provider.',
      );
    return definition.data;
  }

  private async start(
    id: string,
    run: WorkflowRun,
    binding: Launch,
    workflow: ResolvedWorkflow,
    catalog: DefinitionCatalog,
    definition: ReturnType<WorkflowOrchestrator['definition']>,
    signal: AbortSignal,
  ) {
    const current = run.sessionId && this.ports.session(run.sessionId);
    if (!current) throw invalid('The requesting session is unavailable.');
    this.parent(current, run.id);
    try {
      return await this.ports.children.withSlot(run, id, () =>
        this.ports.children.startPinned({
          run,
          signal,
          definition,
          item: {
            index: 0,
            title: definition.title,
            prompt: binding.input.prompt,
          },
          directory: binding.directory,
          workflow,
          launchFingerprints: workflowLaunchFingerprints(workflow, catalog),
          runId: id,
          stepId: null,
          now: () => new Date(),
        }),
      );
    } catch (error) {
      throw invalid(
        error instanceof Error
          ? error.message
          : 'The child workflow could not start.',
      );
    }
  }
}
