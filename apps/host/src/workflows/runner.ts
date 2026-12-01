import { untilExecutor } from './steps/until';
import { PROJECT_BROWSER_REFUSAL } from './step-settings';
import {
  ancestors,
  parseDurationMs,
  hasExternalEffect,
  incoming,
  parseWorkflowCondition,
  isChildWorkflowStep,
  workflowLimits,
  stepResultSchema,
  type DefinitionCatalog,
  type GraphEdge,
  type DesktopEvent,
  type WorkflowRun,
  type PinnedHumanDecision,
  type GateRecommendation,
  type WorkflowTriage,
  type Review,
  type WorkflowCiWait,
  type WorkflowChildItem,
  type WorkflowRunStatus,
  type WorkflowStepRecord,
  type WorkflowStepState,
  type ResolvedWorkflow,
  type ResolvedStep,
  type RunWorkflowStepsInput,
  type StepPhase,
  type StepResult,
  type Evidence,
  type StepType,
} from '@nesvo/contracts';
import { createHash, randomUUID } from 'node:crypto';
import { laneDecision, lightDiffRisk } from './triage';
import { realpathSync, statSync } from 'node:fs';
import { basename, extname, isAbsolute, join } from 'node:path';
import {
  DefinitionError,
  loadCatalog,
  loadSpec,
  resolveWorkflow,
  type LoadedSpec,
} from './definitions';
import { filterResultText, type EvidenceStore } from './evidence';
import { emptyProjectProfile, projectChecks } from './project-checks';
import type { WorkflowRunStore } from './store';
import { terminalEnvironment } from '../environment/source';

export const NO_AUTHOR_ATTENTION = 'No author session on this host';
export const EXECUTOR_UNAVAILABLE = 'Executor not available';
export const MANUAL_GATE_PROVIDER = 'Claude Code';
export const MANUAL_GATE_MODEL = 'default';
export const AUTHOR_BUSY_MS = 60_000;
export const AUTHOR_BUSY_ATTENTION =
  'The session folder stayed in use by another session';
export const AUTHOR_UNAVAILABLE_ATTENTION =
  'The task session is not available on this host.';

export type TurnState =
  'none' | 'running' | 'completed' | 'failed' | 'stopped' | 'interrupted';

export type TurnKind = 'plan' | 'implement' | 'correction';

export type AuthorTurn =
  | { runId: string; kind: 'plan' | 'implement'; messageId: string }
  | { runId: string; kind: 'correction'; prompt: string; messageId: string };

export type AuthorPort = {
  turnState: (run: WorkflowRun, messageId: string) => TurnState;
  failedSkillTurn?: (run: WorkflowRun, messageId: string) => string | null;
  sendTurn: (
    turn: AuthorTurn,
  ) => 'sent' | 'busy' | 'unavailable' | { refusal: string };
  stop: (runId: string) => void;
};

export const deterministicId = (seed: string): string => {
  const hex = createHash('sha256').update(seed).digest('hex');
  const variant = ((Number.parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

export const turnMessageId = (
  runId: string,
  kind: TurnKind,
  attempt: number,
): string => deterministicId(`workflow-turn:${runId}:${kind}:${attempt}`);

export const correctionMessageId = (
  runId: string,
  stepId: string,
  attempt: number,
): string =>
  deterministicId(`workflow-turn:${runId}:correction:${stepId}:${attempt}`);

export type StepExecution = {
  run: WorkflowRun;
  step: WorkflowStepRecord;
  definition: ResolvedStep;
  outputs: ReadonlyMap<string, Readonly<Record<string, string>>>;
  probeFindings?: readonly Evidence[];
  stepReply?: string;
  skillDirectories?: readonly string[];
  signal: AbortSignal;
  evidence: StepEvidence;
  environment: NodeJS.ProcessEnv;
  environmentTrust?: 'full' | 'restricted';
  now: () => Date;
  link: (sessionId: string) => void;
  saveDeliveredRules?: (
    entries: NonNullable<WorkflowStepRecord['deliveredRules']>,
  ) => void;
  setSigningBlocked?: (blocked: boolean) => boolean;
  saveExternalTask?: (progress: NonNullable<WorkflowStepRecord['externalTask']>) => boolean;
  saveCiWait?: (checkpoint: WorkflowCiWait) => boolean;
  saveChildren?: (items: WorkflowChildItem[]) => boolean;
  recovering?: boolean;
};

export type StepEvidence = Pick<
  EvidenceStore,
  'write' | 'recordProcess' | 'clearProcess'
> & Partial<Pick<EvidenceStore, 'browserEvidence'>>;

export type StepOutcome =
  | { kind: 'result' | 'repeat'; result: StepResult }
  | { kind: 'skipped'; reason: string }
  | { kind: 'interrupted' }
  | {
      kind: 'awaiting-human';
      decisionForm?: PinnedHumanDecision;
      recommendation?: GateRecommendation;
      reviewId: string | null;
      reviewVersion: number | null;
      definitionChanges: string[];
    };

export type StepExecutor = (execution: StepExecution) => Promise<StepOutcome>;

export type RunnerStore = Pick<
  WorkflowRunStore,
  | 'transact'
  | 'insertRun'
  | 'replaceRun'
  | 'getRun'
  | 'listRuns'
  | 'activeRunForDirectory'
  | 'insertStep'
  | 'replaceStep'
  | 'getStep'
  | 'stepsForRun'
  | 'beginStep'
  | 'prune'
  | 'unfinishedRunIds'
>;

export type RunnerDefinitions = {
  loadCatalog: (
    directory: string,
    signal: AbortSignal,
  ) => Promise<DefinitionCatalog>;
  loadSpec: (
    path: string,
    directory: string,
    signal: AbortSignal,
  ) => Promise<LoadedSpec>;
  resolveWorkflow: (
    name: string,
    catalog: DefinitionCatalog,
  ) => ResolvedWorkflow;
};

export type RunnerClock = {
  now: () => Date;
  setTimer?: (callback: () => void, delayMs: number) => unknown;
  clearTimer?: (timer: unknown) => void;
};

export type RunnerPorts = {
  store: RunnerStore;
  definitions?: RunnerDefinitions;
  clock?: RunnerClock;
  emit: (event: DesktopEvent) => void;
  evidence: StepEvidence & Partial<Pick<EvidenceStore, 'stopOrphans'>>;
  stepExecutors: Partial<Record<StepType, StepExecutor>>;
  projectMappingApproved?: (root: string, hash: string) => boolean;
  author?: AuthorPort;
  autoDecide?: (
    execution: StepExecution,
    run: WorkflowRun,
    step: WorkflowStepRecord,
  ) => Promise<void>;
  triage?: (
    run: WorkflowRun,
    signal: AbortSignal,
  ) => Promise<WorkflowTriage | null>;
  review?: (sessionId: string) => Review | undefined;
  stopChildren?: (runId: string) => void;
  createManualSession?: (run: WorkflowRun) => string;
  environment?: NodeJS.ProcessEnv;
  environmentTrust?: (run: WorkflowRun) => Promise<'full' | 'restricted'>;
  browserSteps?: boolean;
  projectBrowser?: () => boolean;
  ruleMetrics?: {
    recordDelivery: (keys: readonly string[], at: string) => void;
    recordCitations: (keys: readonly string[], at: string) => void;
  };
};

export class WorkflowRunError extends Error {
  constructor(
    readonly code:
      | 'busy'
      | 'not-found'
      | 'invalid-request'
      | 'invalid-directory'
      | 'unavailable',
    message: string,
  ) {
    super(message);
  }
}

export const unavailableExecutor: StepExecutor = () =>
  Promise.resolve({ kind: 'skipped', reason: EXECUTOR_UNAVAILABLE });

export const fileDefinitions: RunnerDefinitions = {
  loadCatalog,
  loadSpec,
  resolveWorkflow,
};

export const nextRetryDelayMs = (
  steps: readonly WorkflowStepRecord[],
  now: number,
): number | null => {
  const due = Math.min(
    ...[...latestAttempts(steps).values()].flatMap(step => {
      const time =
        step.state === 'pending' && step.retryAt ? Date.parse(step.retryAt) : 0;
      return time > now ? [time] : [];
    }),
  );
  return Number.isFinite(due) ? due - now : null;
};

const systemClock: RunnerClock = {
  now: () => new Date(),
  setTimer: (callback, delayMs) => setTimeout(callback, delayMs),
  clearTimer: timer => clearTimeout(timer as ReturnType<typeof setTimeout>),
};

const TERMINAL_STATUSES: readonly WorkflowRunStatus[] = [
  'passed',
  'failed',
  'rejected',
  'stopped',
  'interrupted',
];
const WAITING_STATUSES: readonly WorkflowRunStatus[] = [
  'awaiting-human',
  'needs-attention',
  ...TERMINAL_STATUSES,
];
const AUTHOR_STATUSES: readonly WorkflowRunStatus[] = [
  'pending',
  'planning',
  'implementing',
  'fixing',
];
const ACTIVE_STEP_STATES: readonly WorkflowStepState[] = [
  'running',
  'awaiting-human',
  'uncertain',
];
const COMPLETE_STEP_STATES: readonly WorkflowStepState[] = [
  'passed',
  'done',
  'skipped',
];
const FAILED_STEP_STATES: readonly WorkflowStepState[] = ['failed', 'error'];
const SESSION_STEP_STATES: readonly WorkflowStepState[] = [
  'running',
  'awaiting-human',
];
const SERIAL_STEP_TYPES: readonly StepType[] = ['agent', 'check', 'human'];
const PARALLEL_STEP_LIMIT = 4;
const PHASE_RANK = {
  plan: 0,
  'pre-done': 1,
  'pre-push': 2,
} as const satisfies Record<StepPhase, number>;
const VERDICT_STATES = {
  pass: 'passed',
  fail: 'failed',
  blocked: 'blocked',
  done: 'done',
  error: 'error',
} as const satisfies Record<StepResult['status'], WorkflowStepState>;
const NEXT_PHASE = {
  plan: null,
  'pre-done': 'pre-push',
  'pre-push': null,
} as const satisfies Record<StepPhase, StepPhase | null>;

export type Move =
  | { kind: 'wait' }
  | { kind: 'begin-phase'; phase: StepPhase }
  | { kind: 'status'; status: WorkflowRunStatus }
  | { kind: 'attention'; message: string }
  | {
      kind: 'finish';
      status: 'passed' | 'failed' | 'stopped' | 'interrupted';
      message?: string;
    }
  | { kind: 'start-step'; step: WorkflowStepRecord }
  | {
      kind: 'mark-unreached';
      step: WorkflowStepRecord;
      reason: string;
      closed: boolean;
    }
  | { kind: 'reopen-step'; step: WorkflowStepRecord }
  | { kind: 'send-turn'; turn: AuthorTurn };

export type MoveContext = {
  turnState: (messageId: string) => TurnState;
  failedSkillTurn?: (messageId: string) => string | null;
  hasAuthor: boolean;
  now?: number;
};

const TURN_LABELS = {
  plan: 'planning',
  implement: 'implementation',
  correction: 'correction',
} as const satisfies Record<TurnKind, string>;

export const MISSING_CORRECTION_ATTENTION =
  'The correction requested at a gate could not be found.';

const WAIT: Move = { kind: 'wait' };

const bounded = (value: string, limit: number) =>
  value.length > limit ? `${value.slice(0, limit - 1)}…` : value;

export function latestAttempts(
  steps: readonly WorkflowStepRecord[],
): Map<number, WorkflowStepRecord> {
  const latest = new Map<number, WorkflowStepRecord>();
  for (const step of steps) {
    const current = latest.get(step.index);
    if (!current || step.attempt >= current.attempt)
      latest.set(step.index, step);
  }
  return latest;
}

const phaseIndices = (workflow: ResolvedWorkflow, phase: StepPhase) =>
  workflow.steps.flatMap((step, index) =>
    step.phase === phase ? [index] : [],
  );

const failureAttention = (step: WorkflowStepRecord) =>
  bounded(
    `Step "${step.name}" ${step.state === 'error' ? 'reported an error' : 'failed'}: ${step.result?.summary ?? 'no result was recorded.'}`,
    workflowLimits.attention,
  );

const needsPlanningTurn = (workflow: ResolvedWorkflow) =>
  Boolean(workflow.lanes) ||
  workflow.steps.some(
    step =>
      step.phase === 'plan' &&
      (step.type === 'agent' || step.type === 'check' || step.type === 'human'),
  );

const afterImplementation = (run: WorkflowRun): Move => {
  for (const phase of ['pre-done', 'pre-push'] as const)
    if (phaseIndices(run.workflow, phase).length > 0)
      return { kind: 'begin-phase', phase };
  return { kind: 'finish', status: 'passed' };
};

const afterPlanning = (run: WorkflowRun): Move =>
  phaseIndices(run.workflow, 'plan').length > 0
    ? { kind: 'begin-phase', phase: 'plan' }
    : { kind: 'status', status: 'implementing' };

const authorTurn = (
  run: WorkflowRun,
  kind: 'plan' | 'implement',
): AuthorTurn => ({
  runId: run.id,
  kind,
  messageId: turnMessageId(run.id, kind, 1),
});

const turnMove = (
  state: TurnState,
  turn: AuthorTurn,
  completed: () => Move,
  failedSkillTurn?: MoveContext['failedSkillTurn'],
): Move => {
  const label = TURN_LABELS[turn.kind];
  if (state === 'none') return { kind: 'send-turn', turn };
  if (state === 'completed') return completed();
  if (state === 'failed') {
    const skillFailure = failedSkillTurn?.(turn.messageId);
    return skillFailure
      ? { kind: 'finish', status: 'failed', message: skillFailure }
      : {
          kind: 'attention',
          message: `The ${label} turn failed. Open the session for details.`,
        };
  }
  if (state === 'stopped')
    return {
      kind: 'finish',
      status: 'stopped',
      message: `The ${label} turn was stopped.`,
    };
  if (state === 'interrupted')
    return {
      kind: 'finish',
      status: 'interrupted',
      message: `The ${label} turn was interrupted before it finished.`,
    };
  return WAIT;
};

const requestedCorrection = (
  run: WorkflowRun,
  steps: readonly WorkflowStepRecord[],
): { step: WorkflowStepRecord; comment: string } | null => {
  if (!run.phase) return null;
  const latest = latestAttempts(steps);
  for (const index of phaseIndices(run.workflow, run.phase)) {
    const step = latest.get(index);
    if (step?.state === 'failed' && step.decision?.kind === 'fix')
      return { step, comment: step.decision.comment };
  }
  return null;
};

const fixMove = (
  run: WorkflowRun,
  steps: readonly WorkflowStepRecord[],
  context: MoveContext,
): Move => {
  const correction = requestedCorrection(run, steps);
  if (!correction)
    return { kind: 'attention', message: MISSING_CORRECTION_ATTENTION };
  const turn: AuthorTurn = {
    runId: run.id,
    kind: 'correction',
    prompt: correction.comment,
    messageId: correctionMessageId(
      run.id,
      correction.step.id,
      correction.step.attempt,
    ),
  };
  return turnMove(context.turnState(turn.messageId), turn, () =>
    run.phase === 'plan'
      ? { kind: 'begin-phase', phase: 'plan' }
      : afterImplementation(run),
  );
};

const authorMove = (
  run: WorkflowRun,
  steps: readonly WorkflowStepRecord[],
  context: MoveContext,
): Move => {
  if (run.status === 'pending')
    return needsPlanningTurn(run.workflow)
      ? { kind: 'status', status: 'planning' }
      : afterPlanning(run);
  if (run.status === 'planning') {
    const turn = authorTurn(run, 'plan');
    return turnMove(
      context.turnState(turn.messageId),
      turn,
      () => afterPlanning(run),
      context.failedSkillTurn,
    );
  }
  if (run.status === 'implementing') {
    const turn = authorTurn(run, 'implement');
    return turnMove(
      context.turnState(turn.messageId),
      turn,
      () => afterImplementation(run),
      context.failedSkillTurn,
    );
  }
  if (run.status === 'fixing') return fixMove(run, steps, context);
  return WAIT;
};

const completedPhase = (run: WorkflowRun, context: MoveContext): Move => {
  if (!run.sessionId || run.manual) return { kind: 'finish', status: 'passed' };
  if (!context.hasAuthor)
    return { kind: 'attention', message: NO_AUTHOR_ATTENTION };
  if (run.phase === 'plan') return { kind: 'status', status: 'implementing' };
  const next = run.phase ? NEXT_PHASE[run.phase] : null;
  return next && phaseIndices(run.workflow, next).length > 0
    ? { kind: 'begin-phase', phase: next }
    : { kind: 'finish', status: 'passed' };
};

type NodeOutcome = 'success' | 'failure' | 'unreached' | null;
type EdgeState = 'fired' | 'dead' | 'closed' | 'missing' | 'open';
type IncomingEdge = {
  edge: GraphEdge;
  outcome: NodeOutcome;
  state: EdgeState;
  order: number;
};

const outcomeOf = (step: WorkflowStepRecord | undefined): NodeOutcome => {
  if (!step) return null;
  if (COMPLETE_STEP_STATES.includes(step.state)) return 'success';
  if (FAILED_STEP_STATES.includes(step.state)) return 'failure';
  return step.state === 'unreached' ? 'unreached' : null;
};

const edgeState = (edge: GraphEdge, outcome: NodeOutcome): EdgeState => {
  if (!outcome) return 'open';
  if (outcome === 'unreached') return 'dead';
  return edge.when === 'any' || edge.when === outcome ? 'fired' : 'dead';
};

const routedEdgeState = (
  run: WorkflowRun,
  edge: GraphEdge,
  source: WorkflowStepRecord | undefined,
  outcome: NodeOutcome,
  steps: ReadonlyMap<string, WorkflowStepRecord>,
): EdgeState => {
  if (!outcome) return 'open';
  if (source?.skip?.routeClosed) return 'closed';
  if (!edge.predicate || outcome === 'unreached')
    return edgeState(edge, outcome);
  const condition = parseWorkflowCondition(edge.predicate);
  if (!condition) return 'missing';
  const input = condition.input;
  const producer = input.kind === 'output' ? steps.get(input.step) : undefined;
  const outputs =
    producer && !producer.skip ? producer.result?.outputs : undefined;
  const value =
    input.kind === 'stack'
      ? run.projectProfile?.stack
      : input.kind === 'lane'
        ? run.lane?.effective
        : input.kind === 'output' &&
            outputs &&
            Object.hasOwn(outputs, input.key)
          ? outputs[input.key]
          : undefined;
  if (value === undefined) return 'missing';
  const matches =
    condition.operator === '=='
      ? value === condition.value
      : value !== condition.value;
  return matches ? edgeState(edge, outcome) : 'closed';
};

export const conditionalGraph = (run: WorkflowRun) =>
  Boolean(run.workflow.lanes) ||
  run.workflow.graph.edges.some(edge => edge.predicate) ||
  run.workflow.steps.some(
    step => step.join === 'reached' || step.required || step.decision,
  );

const externalGatePassed = (step: WorkflowStepRecord | undefined) =>
  step?.state === 'passed' &&
  step.decision?.actor !== 'policy' &&
  (step.decision?.answer?.kind !== 'files' ||
    step.decision.answer.paths.length === step.decisionForm?.files?.length);

export const requiredStep = (step: ResolvedStep) =>
  step.required || step.type === 'human' || step.type === 'wait-ci';

const unreachedReason = (source: string, outcome: NodeOutcome) =>
  bounded(
    `Not reached: "${source}" ${outcome === 'unreached' ? 'was not reached' : outcome === 'success' ? 'passed' : 'failed'}`,
    workflowLimits.skipReason,
  );

const isSerial = (step: WorkflowStepRecord) =>
  SERIAL_STEP_TYPES.includes(step.type);

const EXCLUSIVE_STEP_TYPES = {
  command: [],
  check: [],
  action: ['human'],
  agent: [],
  human: ['action'],
  'external-task': [],
  'wait-ci': [],
  until: [],
  probe: [],
  session: [],
  'fan-out': [],
} as const satisfies Record<StepType, readonly StepType[]>;

const admits = (
  all: readonly WorkflowStepRecord[],
  step: WorkflowStepRecord,
  run: WorkflowRun,
): boolean => {
  const ownSession = (row: WorkflowStepRecord) =>
    row.type === 'agent' && run.workflow.steps[row.index]?.runs_in === 'new';
  const parallelLimit =
    run.workflow.max_parallel_steps ?? PARALLEL_STEP_LIMIT;
  if (ownSession(step))
    return (
      all.filter(other => other.state === 'running' && !isSerial(other))
        .length < parallelLimit
    );
  const rows = all.filter(row => !ownSession(row));
  const excluded: readonly StepType[] = EXCLUSIVE_STEP_TYPES[step.type];
  if (
    rows.some(
      other =>
        excluded.includes(other.type) &&
        SESSION_STEP_STATES.includes(other.state),
    )
  )
    return false;
  return isSerial(step)
    ? !rows.some(
        other => isSerial(other) && SESSION_STEP_STATES.includes(other.state),
      )
    : rows.filter(other => !isSerial(other) && other.state === 'running')
        .length < parallelLimit;
};

const checkingMove = (
  run: WorkflowRun,
  phase: StepPhase,
  steps: readonly WorkflowStepRecord[],
  context: MoveContext,
): Move => {
  const latest = latestAttempts(steps);
  const rows: WorkflowStepRecord[] = [];
  for (const index of phaseIndices(run.workflow, phase)) {
    const step = latest.get(index);
    if (!step) return WAIT;
    rows.push(step);
  }
  if (
    !run.workflow.graph.explicit &&
    rows.some(step => ACTIVE_STEP_STATES.includes(step.state))
  )
    return WAIT;
  const blocked = rows.find(step => step.state === 'blocked');
  if (blocked)
    return {
      kind: 'attention',
      message: bounded(
        blocked.result?.summary || `Step "${blocked.name}" is blocked.`,
        workflowLimits.attention,
      ),
    };
  const all = [...latest.values()];
  const named = new Map(all.map(step => [step.name, step]));
  const edgesInto = (step: WorkflowStepRecord): IncomingEdge[] =>
    incoming(run.workflow.graph, step.name)
      .map(edge => {
        const source = named.get(edge.from);
        const outcome = outcomeOf(source);
        return {
          edge,
          outcome,
          state: routedEdgeState(run, edge, source, outcome, named),
          order: source?.index ?? workflowLimits.stepsPerRun,
        };
      })
      .sort((left, right) => left.order - right.order);
  const routes = (step: WorkflowStepRecord) => {
    const edges = edgesInto(step);
    const reached = run.workflow.steps[step.index]?.join === 'reached';
    const active = reached
      ? edges.filter(edge => edge.state !== 'closed')
      : edges;
    return {
      ready:
        (!edges.length || Boolean(active.length)) &&
        active.every(edge => edge.state === 'fired'),
      closed:
        edges.length > 0 &&
        (reached
          ? !active.length
          : edges.some(edge => edge.state === 'closed')) &&
        edges.every(
          edge =>
            edge.state !== 'open' &&
            edge.state !== 'missing' &&
            edge.state !== 'dead',
        ),
      dead: active.find(edge => edge.state === 'dead'),
      missing: active.find(edge => edge.state === 'missing'),
      open: active.some(edge => edge.state === 'open'),
    };
  };
  const halted =
    !run.workflow.graph.explicit &&
    rows.some(step => FAILED_STEP_STATES.includes(step.state));
  const pending = rows.filter(step => step.state === 'pending');
  const skippedReview = pending.find(
    step =>
      run.lane?.effective === 'light' &&
      step.name === run.workflow.lanes?.light.omit,
  );
  if (skippedReview)
    return {
      kind: 'mark-unreached',
      step: skippedReview,
      reason: 'Not reached: the light lane omits this optional review.',
      closed: true,
    };
  const ready = halted
    ? []
    : pending.filter(
        step =>
          (!step.retryAt ||
            Date.parse(step.retryAt) <= (context.now ?? Date.now())) &&
          routes(step).ready &&
          ancestors(run.workflow.graph, step.name).every(name =>
            Boolean(outcomeOf(named.get(name))),
          ),
      );
  const start = ready.find(step => admits(all, step, run));
  if (start) return { kind: 'start-step', step: start };
  if (run.workflow.graph.explicit) {
    for (const step of pending) {
      const route = routes(step);
      if (
        route.closed ||
        (route.dead &&
          (!conditionalGraph(run) || (!route.open && !route.missing)))
      )
        return {
          kind: 'mark-unreached',
          step,
          reason: route.dead
            ? unreachedReason(route.dead.edge.from, route.dead.outcome)
            : bounded(
                `Not reached: a condition on the incoming route to "${step.name}" was false.`,
                workflowLimits.skipReason,
              ),
          closed: route.closed,
        };
    }
    const reopened = rows.find(
      step =>
        step.state === 'unreached' &&
        !(
          run.lane?.effective === 'light' &&
          step.name === run.workflow.lanes?.light.omit
        ) &&
        !routes(step).closed &&
        !routes(step).dead,
    );
    if (reopened) return { kind: 'reopen-step', step: reopened };
  }
  if (
    ready.length > 0 ||
    pending.some(
      step =>
        step.retryAt && Date.parse(step.retryAt) > (context.now ?? Date.now()),
    ) ||
    rows.some(step => ACTIVE_STEP_STATES.includes(step.state))
  )
    return WAIT;
  const interrupted = rows.find(step => step.state === 'interrupted');
  if (interrupted)
    return {
      kind: 'attention',
      message: `Step "${interrupted.name}" was interrupted before it finished.`,
    };
  const failed = rows.find(step => FAILED_STEP_STATES.includes(step.state));
  if (failed)
    return run.workflow.steps[failed.index]?.on_fail === 'fix'
      ? { kind: 'attention', message: failureAttention(failed) }
      : { kind: 'finish', status: 'failed' };
  if (conditionalGraph(run)) {
    const missing = pending.find(step => routes(step).missing);
    if (missing)
      return {
        kind: 'attention',
        message: `An input for the route to "${missing.name}" is unavailable.`,
      };
    const uncovered = rows.find(step => {
      const definition = run.workflow.steps[step.index];
      return definition && requiredStep(definition) && step.state !== 'passed';
    });
    if (uncovered)
      return {
        kind: 'attention',
        message: `Required step "${uncovered.name}" did not pass on this route.`,
      };
    if (pending.length) return WAIT;
  }
  return completedPhase(run, context);
};

const runMove = (
  run: WorkflowRun,
  steps: readonly WorkflowStepRecord[],
  context: MoveContext,
): Move => {
  if (WAITING_STATUSES.includes(run.status)) return WAIT;
  if (run.sessionId && !run.manual && AUTHOR_STATUSES.includes(run.status))
    return context.hasAuthor
      ? authorMove(run, steps, context)
      : { kind: 'attention', message: NO_AUTHOR_ATTENTION };
  if (run.status === 'pending')
    return run.phase && phaseIndices(run.workflow, run.phase).length > 0
      ? { kind: 'begin-phase', phase: run.phase }
      : { kind: 'attention', message: 'The run has no steps to check.' };
  if (run.status !== 'checking' || !run.phase) return WAIT;
  return checkingMove(run, run.phase, steps, context);
};

export function nextMove(
  run: WorkflowRun,
  steps: readonly WorkflowStepRecord[],
  context: MoveContext,
): Move {
  const move = runMove(run, steps, context);
  return (move.kind === 'begin-phase' || move.kind === 'send-turn') &&
    [...latestAttempts(steps).values()].some(step => step.state === 'running')
    ? WAIT
    : move;
}

type PassState = { again: boolean; done: Promise<void> };
type BusyTurn = { timer: unknown; expired: boolean };
type ActiveStep = {
  runId: string;
  controller: AbortController;
  done: Promise<void>;
};

export class WorkflowRunner {
  private readonly store: RunnerStore;
  private readonly definitions: RunnerDefinitions;
  private readonly clock: RunnerClock;
  private readonly emit: (event: DesktopEvent) => void;
  private readonly evidence: RunnerPorts['evidence'];
  private readonly executors: RunnerPorts['stepExecutors'];
  private readonly author: AuthorPort | undefined;
  private readonly autoDecide: RunnerPorts['autoDecide'];
  private readonly triage: RunnerPorts['triage'];
  private readonly review: RunnerPorts['review'];
  private readonly triaging = new Map<string, AbortController>();
  private readonly stopChildren: RunnerPorts['stopChildren'];
  private readonly createManualSession: RunnerPorts['createManualSession'];
  private readonly environmentPort: NodeJS.ProcessEnv | undefined;
  private readonly environmentTrust:
    | ((run: WorkflowRun) => Promise<'full' | 'restricted'>)
    | undefined;

  private get environment(): NodeJS.ProcessEnv {
    return this.environmentPort ?? terminalEnvironment.host();
  }
  private readonly browserSteps: boolean;
  private readonly projectBrowser: () => boolean;
  private readonly ruleMetrics: RunnerPorts['ruleMetrics'];
  private readonly projectMappingApproved: RunnerPorts['projectMappingApproved'];
  private readonly passes = new Map<string, PassState>();
  private readonly active = new Map<string, ActiveStep>();
  private readonly retryTimers = new Map<string, unknown>();
  private readonly busy = new Map<string, BusyTurn>();
  private readonly pending = new Set<Promise<unknown>>();
  private readonly observingRecoveredChildren = new Set<string>();
  private closed = false;

  constructor(ports: RunnerPorts) {
    this.store = ports.store;
    this.definitions = ports.definitions ?? fileDefinitions;
    this.clock = ports.clock ?? systemClock;
    this.emit = ports.emit;
    this.evidence = ports.evidence;
    this.executors = ports.stepExecutors;
    this.author = ports.author;
    this.autoDecide = ports.autoDecide;
    this.triage = ports.triage;
    this.review = ports.review;
    this.stopChildren = ports.stopChildren;
    this.createManualSession = ports.createManualSession;
    this.environmentPort = ports.environment;
    this.environmentTrust = ports.environmentTrust;
    this.browserSteps = ports.browserSteps === true;
    this.projectBrowser = ports.projectBrowser ?? (() => false);
    this.ruleMetrics = ports.ruleMetrics;
    this.projectMappingApproved = ports.projectMappingApproved;
  }

  async startManualRun(
    input: RunWorkflowStepsInput,
    signal: AbortSignal,
  ): Promise<WorkflowRun> {
    const directory = this.resolveDirectory(input.directory);
    const phase = input.phase ?? 'pre-done';
    const specPath = isAbsolute(input.specPath)
      ? input.specPath
      : join(directory, input.specPath);
    this.ensureIdle(directory);
    let loaded: LoadedSpec;
    let workflow: ResolvedWorkflow;
    try {
      loaded = await this.definitions.loadSpec(specPath, directory, signal);
      workflow = this.definitions.resolveWorkflow(
        loaded.spec.workflow,
        await this.definitions.loadCatalog(directory, signal),
      );
    } catch (error) {
      throw definitionFailure(error);
    }
    if (phaseIndices(workflow, phase).length === 0)
      throw new WorkflowRunError(
        'invalid-request',
        `Workflow "${workflow.name}" has no steps in phase ${phase}.`,
      );
    if (this.closed)
      throw new WorkflowRunError('unavailable', 'The host is shutting down.');
    this.ensureIdle(directory);
    const now = this.timestamp();
    const run: WorkflowRun = {
      id: randomUUID(),
      revision: 1,
      workflow,
      specPath: loaded.source.path,
      specHash: loaded.source.contentHash,
      specTitle: bounded(
        loaded.spec.title ??
          (basename(loaded.source.path, extname(loaded.source.path)) ||
            'Task spec'),
        100,
      ),
      sessionId: null,
      directory,
      projectRoot: directory,
      isolation: null,
      gateProvider: MANUAL_GATE_PROVIDER,
      gateModel: MANUAL_GATE_MODEL,
      status: 'pending',
      phase,
      currentStepIndex: null,
      attention: null,
      createdAt: now,
      updatedAt: now,
      finishedAt: null,
    };
    const needsSession = workflow.steps.some(
      step =>
        step.phase === phase &&
        (isChildWorkflowStep(step.type) || step.type === 'check' || step.type === 'human'),
    );
    if (needsSession) run.manual = true;
    if (!this.store.insertRun(run))
      throw new WorkflowRunError(
        'unavailable',
        'The run could not be saved. Try again.',
      );
    if (needsSession && this.createManualSession) {
      try {
        run.sessionId = this.createManualSession(run);
      } catch (error) {
        this.writeRun(run, { status: 'failed', finishedAt: this.timestamp() });
        throw error;
      }
      if (!this.store.replaceRun(run, run.revision))
        throw new WorkflowRunError(
          'unavailable',
          'The workflow run could not be linked to its session.',
        );
    }
    this.emit({ type: 'workflow-run-changed', run });
    this.store.prune(directory);
    this.track(this.advanceRun(run.id));
    return run;
  }

  advanceRun(runId: string): Promise<void> {
    const current = this.passes.get(runId);
    if (current) {
      current.again = true;
      return current.done;
    }
    const state: PassState = { again: true, done: Promise.resolve() };
    state.done = Promise.resolve().then(async () => {
      try {
        while (state.again && !this.closed) {
          state.again = false;
          await this.pass(runId);
        }
      } finally {
        this.passes.delete(runId);
      }
    });
    this.passes.set(runId, state);
    return state.done;
  }

  stop(runId: string): WorkflowRun {
    for (let attempt = 0; attempt < 8; attempt++) {
      const run = this.store.getRun(runId);
      if (!run)
        throw new WorkflowRunError('not-found', 'Workflow run not found.');
      if (TERMINAL_STATUSES.includes(run.status)) return run;
      const now = this.timestamp();
      const stopped: WorkflowRun = {
        ...run,
        revision: run.revision + 1,
        status: 'stopped',
        updatedAt: now,
        finishedAt: now,
      };
      if (!this.store.replaceRun(stopped, run.revision)) continue;
      this.clearBusy(runId);
      this.emit({ type: 'workflow-run-changed', run: stopped });
      if (run.sessionId) this.author?.stop(runId);
      this.abortSteps(runId);
      this.stopChildren?.(runId);
      this.observingRecoveredChildren.delete(runId);
      this.track(this.advanceRun(runId));
      return stopped;
    }
    throw new WorkflowRunError(
      'busy',
      'The run changed while it was being stopped. Try again.',
    );
  }

  recover(): Promise<void> {
    const ids = this.store.unfinishedRunIds();
    for (const id of ids) {
      const run = this.store.getRun(id);
      if (run && run.status === 'pending')
        this.writeRun(run, {
          status: 'interrupted',
          finishedAt: this.timestamp(),
        });
      if (
        this.store
          .stepsForRun(id)
          .some(
            step => step.state === 'running' && isChildWorkflowStep(step.type),
          )
      )
        this.observingRecoveredChildren.add(id);
    }
    const passes = Promise.resolve(this.evidence.stopOrphans?.())
      .catch(() => undefined)
      .then(() => Promise.all(ids.map(id => this.advanceRun(id))))
      .then(() => undefined);
    this.track(passes);
    return passes;
  }

  waitingForIdle(): string[] {
    return [...this.busy.entries()]
      .filter(([, turn]) => !turn.expired)
      .map(([runId]) => runId);
  }

  resume(runId: string): WorkflowRun {
    const run = this.store.getRun(runId);
    if (!run)
      throw new WorkflowRunError('not-found', 'Workflow run not found.');
    if (run.status !== 'interrupted' && run.status !== 'needs-attention')
      throw new WorkflowRunError(
        'invalid-request',
        'Only an interrupted run or a run that needs attention can be resumed.',
      );
    const latest = latestAttempts(this.store.stepsForRun(runId));
    const uncertain = [...latest.values()].find(
      step => step.state === 'uncertain',
    );
    if (uncertain)
      throw new WorkflowRunError(
        'invalid-request',
        `Step \`${uncertain.name}\` may already have run. Mark it done or run it again.`,
      );
    const active = run.parent
      ? undefined
      : this.store.activeRunForDirectory(run.projectRoot);
    if (active && active.id !== run.id)
      throw new WorkflowRunError(
        'busy',
        'A workflow run is already active for this project. Stop it or wait until it ends.',
      );
    if (this.closed)
      throw new WorkflowRunError('unavailable', 'The host is shutting down.');
    const turn = (kind: 'plan' | 'implement'): TurnState =>
      run.sessionId && this.author
        ? this.author.turnState(run, turnMessageId(run.id, kind, 1))
        : 'none';
    const correction = run.sessionId
      ? requestedCorrection(run, this.store.stepsForRun(runId))
      : null;
    const retried =
      run.phase && !correction
        ? phaseIndices(run.workflow, run.phase).flatMap(index => {
            const step = latest.get(index);
            return step && RESUMABLE_STEP_STATES.includes(step.state)
              ? [step]
              : [];
          })
        : [];
    const status = correction
      ? 'fixing'
      : resumeStatus(run, latest, retried.length > 0, turn);
    const awaited = correction
      ? 'correction'
      : status === 'planning'
        ? 'plan'
        : status === 'implementing'
          ? 'implement'
          : null;
    const awaitedState = correction
      ? (this.author?.turnState(
          run,
          correctionMessageId(
            run.id,
            correction.step.id,
            correction.step.attempt,
          ),
        ) ?? 'none')
      : awaited && awaited !== 'correction'
        ? turn(awaited)
        : 'none';
    if (awaited && DEAD_TURN_STATES.includes(awaitedState))
      throw new WorkflowRunError(
        'invalid-request',
        `The ${TURN_LABELS[awaited]} turn did not finish, and a run never repeats a turn. Start a new task.`,
      );
    const now = this.timestamp();
    const next: WorkflowRun = {
      ...run,
      revision: run.revision + 1,
      status,
      attention: null,
      finishedAt: null,
      updatedAt: now,
    };
    const created = retried.map(step => nextAttempt(step, now));
    const written = this.store.transact(() => {
      if (!this.store.replaceRun(next, run.revision)) return false;
      for (const step of created)
        if (!this.store.insertStep(step)) throw new Error('Step row exists.');
      return true;
    });
    if (!written)
      throw new WorkflowRunError(
        'busy',
        'The run changed while it was being resumed. Try again.',
      );
    this.emit({ type: 'workflow-run-changed', run: next });
    for (const step of created)
      this.emit({ type: 'workflow-step-changed', step });
    this.track(this.advanceRun(runId));
    return next;
  }

  async close(): Promise<void> {
    this.closed = true;
    for (const timer of this.retryTimers.values()) this.clearTimer(timer);
    this.retryTimers.clear();
    for (const runId of [...this.busy.keys()]) this.clearBusy(runId);
    for (const controller of this.triaging.values())
      controller.abort('shutdown');
    for (const step of this.active.values()) step.controller.abort('shutdown');
    while (this.pending.size > 0 || this.active.size > 0)
      await Promise.all([
        ...this.pending,
        ...[...this.active.values()].map(step => step.done),
      ]);
  }

  private async pass(runId: string): Promise<void> {
    const limit = workflowLimits.stepsPerRun * 4 + 8;
    for (let iteration = 0; iteration < limit; iteration++) {
      const run = this.store.getRun(runId);
      if (!run || run.awaitingFullAccess) return;
      const timer = this.retryTimers.get(runId);
      if (timer) this.clearTimer(timer);
      this.retryTimers.delete(runId);
      if (TERMINAL_STATUSES.includes(run.status)) this.abortSteps(runId);
      else if (
        run.status !== 'needs-attention' &&
        !run.projectProfile &&
        (run.workflow.steps.some(step => step.type === 'check') ||
          run.workflow.graph.edges.some(
            edge =>
              edge.predicate &&
              parseWorkflowCondition(edge.predicate)?.input.kind === 'stack',
          ))
      ) {
        const profile = await projectChecks
          .read(
            run.directory,
            run.workflow.steps,
            this.environment,
            AbortSignal.timeout(8000),
            hash =>
              this.projectMappingApproved?.(run.projectRoot, hash) === true,
          )
          .then(scan => scan.profile, emptyProjectProfile);
        if (
          this.closed ||
          !this.writeRun(run, { semanticsVersion: 1, projectProfile: profile })
        )
          return;
        continue;
      }
      if (await this.prepareLane(run)) continue;
      const steps = this.store.stepsForRun(runId);
      if (this.observeRecoveringChildren(run, steps)) return;
      if (
        !TERMINAL_STATUSES.includes(run.status) &&
        run.status !== 'needs-attention'
      )
        for (const step of steps)
          if (
            (step.type === 'wait-ci' || step.type === 'external-task') &&
            step.state === 'running' &&
            !this.active.has(step.id)
          )
            this.executeStep(run, steps, step);
      const author = this.author;
      const now = this.clock.now().getTime();
      const move = nextMove(run, steps, {
        turnState: messageId =>
          run.sessionId && author ? author.turnState(run, messageId) : 'none',
        failedSkillTurn: run.promptSkill
          ? messageId => author?.failedSkillTurn?.(run, messageId) ?? null
          : undefined,
        hasAuthor: Boolean(author),
        now,
      });
      if (this.closed) return;
      if (move.kind === 'wait') {
        if (run.status === 'checking')
          this.scheduleRetry(runId, steps, now);
        return;
      }
      if (!this.perform(run, steps, move)) return;
    }
  }

  private async prepareLane(run: WorkflowRun): Promise<boolean> {
    const lanes = run.workflow.lanes;
    if (!lanes || this.closed || TERMINAL_STATUSES.includes(run.status))
      return false;
    const planId = turnMessageId(run.id, 'plan', 1);
    const planningComplete =
      run.status === 'planning' &&
      this.author?.turnState(run, planId) === 'completed';
    if (
      !run.lane &&
      (planningComplete || run.manual || !run.sessionId || run.parent)
    ) {
      const forceFull = Boolean(run.forceFullLane);
      const planMessageId = planningComplete ? planId : null;
      if (!planningComplete || forceFull || !this.triage || run.triageStarted)
        return Boolean(
          this.writeRun(run, {
            lane: laneDecision(null, planMessageId, forceFull),
          }),
        );
      if (!this.writeRun(run, { triageStarted: true })) return true;
      const reserved = this.store.getRun(run.id);
      if (!reserved) return true;
      const controller = new AbortController();
      this.triaging.set(run.id, controller);
      try {
        const signal = AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(60_000),
        ]);
        const assessment = await this.triage(reserved, signal).catch(
          () => null,
        );
        if (controller.signal.aborted || this.closed) return true;
        const current = this.store.getRun(run.id);
        if (current?.revision === reserved.revision)
          this.writeRun(current, {
            lane: laneDecision(assessment, planMessageId, false),
          });
        return true;
      } finally {
        this.triaging.delete(run.id);
      }
    }
    if (
      run.lane?.effective !== 'light' ||
      !run.sessionId ||
      !['implementing', 'fixing', 'checking'].includes(run.status) ||
      (run.status === 'checking' && run.phase === 'plan') ||
      this.author?.turnState(run, turnMessageId(run.id, 'implement', 1)) !==
        'completed'
    )
      return false;
    const review = this.review?.(run.sessionId);
    if (run.status === 'fixing') {
      const correction = requestedCorrection(
        run,
        this.store.stepsForRun(run.id),
      );
      if (
        correction &&
        this.author?.turnState(
          run,
          correctionMessageId(
            run.id,
            correction.step.id,
            correction.step.attempt,
          ),
        ) !== 'completed'
      )
        return false;
    }
    if (
      review &&
      review.id === run.lane.review?.id &&
      review.version === run.lane.review.version
    )
      return false;
    const risk = lightDiffRisk(review, lanes);
    if (!risk && !review) return false;
    return Boolean(
      this.writeRun(run, {
        lane: {
          ...run.lane,
          ...(risk ? ({ effective: 'full', rationale: risk } as const) : {}),
          ...(review
            ? { review: { id: review.id, version: review.version } }
            : {}),
        },
      }),
    );
  }

  private observeRecoveringChildren(
    run: WorkflowRun,
    steps: WorkflowStepRecord[],
  ): boolean {
    if (!this.observingRecoveredChildren.has(run.id)) return false;
    const rows = [...latestAttempts(steps).values()];
    const waiting = rows.filter(
      step => step.state === 'running' && isChildWorkflowStep(step.type),
    );
    if (waiting.length) {
      for (const step of waiting)
        if (!this.active.has(step.id)) this.executeStep(run, steps, step, true);
      return true;
    }
    this.observingRecoveredChildren.delete(run.id);
    if (run.status !== 'checking') return false;
    if (
      rows.some(
        step =>
          step.state === 'interrupted' ||
          step.children?.some(item => item.report?.status === 'interrupted'),
      )
    ) {
      this.writeRun(run, {
        status: 'needs-attention',
        attention:
          'The host restarted while child sessions were running. Review the results before resuming.',
      });
      return true;
    }
    return false;
  }

  private scheduleRetry(
    runId: string,
    steps: readonly WorkflowStepRecord[],
    now: number,
  ): void {
    const delay = nextRetryDelayMs(steps, now);
    if (delay === null) return;
    this.retryTimers.set(
      runId,
      this.setTimer(() => {
        this.retryTimers.delete(runId);
        this.track(this.advanceRun(runId));
      }, delay),
    );
  }

  private perform(
    run: WorkflowRun,
    steps: readonly WorkflowStepRecord[],
    move: Exclude<Move, { kind: 'wait' }>,
  ): boolean {
    if (move.kind === 'begin-phase') this.beginPhase(run, move.phase);
    else if (move.kind === 'status')
      this.writeRun(run, { status: move.status });
    else if (move.kind === 'attention')
      this.writeRun(run, {
        status: 'needs-attention',
        attention: move.message,
      });
    else if (move.kind === 'finish')
      this.writeRun(run, {
        status: move.status,
        finishedAt: this.timestamp(),
        ...(move.message ? { attention: move.message } : {}),
      });
    else if (move.kind === 'send-turn') return this.sendTurn(run, move.turn);
    else if (move.kind === 'mark-unreached')
      this.writeStep(move.step, {
        state: 'unreached',
        result: null,
        skip: {
          reason: move.reason,
          at: this.timestamp(),
          ...(move.closed ? { routeClosed: true } : {}),
        },
      });
    else if (move.kind === 'reopen-step') this.reopenStep(move.step);
    else this.startStep(run, steps, move.step);
    return true;
  }

  private abortSteps(runId: string): void {
    this.triaging.get(runId)?.abort('stop');
    for (const step of this.active.values())
      if (step.runId === runId) step.controller.abort('stop');
  }

  private reopenStep(step: WorkflowStepRecord): void {
    const reopened = nextAttempt(step, this.timestamp());
    if (this.store.insertStep(reopened))
      this.emit({ type: 'workflow-step-changed', step: reopened });
  }

  private sendTurn(run: WorkflowRun, turn: AuthorTurn): boolean {
    const result = this.author!.sendTurn(turn);
    if (result === 'sent') {
      this.clearBusy(run.id);
      return true;
    }
    if (result === 'unavailable' || typeof result === 'object') {
      this.clearBusy(run.id);
      this.writeRun(run, {
        status: 'needs-attention',
        attention:
          typeof result === 'object'
            ? result.refusal
            : AUTHOR_UNAVAILABLE_ATTENTION,
      });
      return true;
    }
    const waiting = this.busy.get(run.id);
    if (waiting?.expired) {
      this.clearBusy(run.id);
      this.writeRun(run, {
        status: 'needs-attention',
        attention: AUTHOR_BUSY_ATTENTION,
      });
      return true;
    }
    if (!waiting) {
      const entry: BusyTurn = { timer: null, expired: false };
      this.busy.set(run.id, entry);
      entry.timer = this.setTimer(() => {
        if (this.busy.get(run.id) !== entry) return;
        entry.expired = true;
        this.track(this.advanceRun(run.id));
      }, AUTHOR_BUSY_MS);
    }
    return false;
  }

  private setTimer(callback: () => void, delayMs: number): unknown {
    return this.clock.setTimer && this.clock.clearTimer
      ? this.clock.setTimer(callback, delayMs)
      : setTimeout(callback, delayMs);
  }

  private clearTimer(timer: unknown): void {
    if (this.clock.setTimer && this.clock.clearTimer)
      this.clock.clearTimer(timer);
    else clearTimeout(timer as ReturnType<typeof setTimeout>);
  }

  private clearBusy(runId: string): void {
    const entry = this.busy.get(runId);
    if (!entry) return;
    this.busy.delete(runId);
    this.clearTimer(entry.timer);
  }

  private beginPhase(run: WorkflowRun, phase: StepPhase): void {
    const now = this.timestamp();
    const indices = phaseIndices(run.workflow, phase);
    const next: WorkflowRun = {
      ...run,
      revision: run.revision + 1,
      status: 'checking',
      phase,
      currentStepIndex: indices[0] ?? null,
      attention: null,
      updatedAt: now,
    };
    const existing = latestAttempts(this.store.stepsForRun(run.id));
    const created: WorkflowStepRecord[] = [];
    const loopMembers = new Set(
      run.workflow.steps.flatMap(definition =>
        definition.type === 'until'
          ? [definition.name, ...(definition.repeat ?? [])]
          : [],
      ),
    );
    const written = this.store.transact(() => {
      if (!this.store.replaceRun(next, run.revision)) return false;
      for (const index of indices) {
        const definition = run.workflow.steps[index]!;
        const attempt = (existing.get(index)?.attempt ?? 0) + 1;
        const step: WorkflowStepRecord = {
          id: randomUUID(),
          runId: run.id,
          revision: 1,
          index,
          name: definition.name,
          type: definition.type,
          phase: definition.phase,
          state: 'pending',
          attempt,
          ...(loopMembers.has(definition.name) ? { iteration: 1 } : {}),
          result: null,
          sessionId: null,
          reviewId: null,
          reviewVersion: null,
          skip: null,
          updatedAt: now,
          startedAt: null,
          decision: null,
          definitionChanges: [],
        };
        if (!this.store.insertStep(step)) throw new Error('Step row exists.');
        created.push(step);
      }
      return true;
    });
    if (!written) return;
    this.emit({ type: 'workflow-run-changed', run: next });
    for (const step of created)
      this.emit({ type: 'workflow-step-changed', step });
  }

  private startStep(
    run: WorkflowRun,
    steps: readonly WorkflowStepRecord[],
    step: WorkflowStepRecord,
  ): void {
    const definition = run.workflow.steps[step.index];
    if (!definition) return;
    const namedGates = definition.requires_gates;
    const protectedEffect =
      namedGates || (conditionalGraph(run) && hasExternalEffect(definition));
    const currentSteps = latestAttempts(steps);
    const waived =
      !namedGates &&
      (run.workflow.waive_human_gates || definition.waive_human_gate);
    const upstream = new Set(ancestors(run.workflow.graph, definition.name));
    const gates = run.workflow.steps
      .map((gate, index) => ({ gate, record: currentSteps.get(index) }))
      .filter(
        ({ gate }) =>
          gate.name !== definition.name &&
          (namedGates
            ? namedGates.includes(gate.name) &&
              PHASE_RANK[gate.phase] <= PHASE_RANK[definition.phase]
            : requiredStep(gate) &&
              (PHASE_RANK[gate.phase] < PHASE_RANK[definition.phase] ||
                upstream.has(gate.name))),
      );
    const hasUnmetGate =
      protectedEffect &&
      !waived &&
      (namedGates
        ? gates.some(({ record }) => !externalGatePassed(record))
        : gates.some(
            ({ gate, record }) =>
              !externalGatePassed(record) &&
              (gate.required || record?.state !== 'unreached'),
          ) ||
          !gates.some(
            ({ gate, record }) =>
              gate.type === 'human' && externalGatePassed(record),
          ));
    const blocked = hasUnmetGate
      ? namedGates
        ? 'This action requires its named gates to pass and human decisions to be approved by the operator.'
        : 'An external step requires an operator-approved human gate upstream and every upstream required check. Add a human step before it, name its gates in requires_gates, or set waive_human_gate: true on the step or waive_human_gates: true on the workflow.'
      : this.unmetNeed(definition, run.workflow.source.scope);
    if (blocked) {
      const now = this.timestamp();
      this.writeStep(step, {
        state: 'blocked',
        result: this.verdict(step, 'blocked', blocked, now, now),
      });
      return;
    }
    const currentIndex = Math.min(
      step.index,
      ...[...latestAttempts(steps).values()]
        .filter(other => SESSION_STEP_STATES.includes(other.state))
        .map(other => other.index),
    );
    if (run.currentStepIndex !== currentIndex)
      if (!this.writeRun(run, { currentStepIndex: currentIndex })) return;
    const running = this.store.beginStep(
      step.id,
      step.revision,
      this.timestamp(),
    );
    if (!running) return;
    this.emit({ type: 'workflow-step-changed', step: running });
    this.executeStep(run, steps, running);
  }

  private executeStep(
    run: WorkflowRun,
    steps: readonly WorkflowStepRecord[],
    running: WorkflowStepRecord,
    recovering = false,
  ): void {
    const definition = run.workflow.steps[running.index];
    if (!definition) return;
    const controller = new AbortController();
    const execution: StepExecution = {
      run: this.store.getRun(run.id) ?? run,
      step: running,
      definition,
      outputs: ancestorOutputs(run, steps, running),
      probeFindings:
        definition.type === 'agent'
          ? pendingProbeFindings(run, steps, running)
          : undefined,
      signal: controller.signal,
      evidence: this.evidence,
      environment: this.environment,
      now: () => this.clock.now(),
      link: sessionId => this.linkStep(running, sessionId),
      recovering,
      saveDeliveredRules: entries => {
        const current = this.store.getStep(running.id);
        if (current?.state !== 'running' || current.deliveredRules) return;
        const updatedAt = this.timestamp();
        const next = {
          ...current,
          updatedAt,
          revision: current.revision + 1,
          deliveredRules: entries,
        };
        const written = this.store.transact(() => {
          if (!this.store.replaceStep(next, current.revision)) return false;
          this.ruleMetrics?.recordDelivery(
            entries.map(item => item.key),
            updatedAt,
          );
          return true;
        });
        if (written) this.emit({ type: 'workflow-step-changed', step: next });
      },
      saveChildren: children => {
        const current = this.store.getStep(running.id);
        return (
          current?.state === 'running' && this.writeStep(current, { children })
        );
      },
      setSigningBlocked: signingBlocked => {
        const current = this.store.getStep(running.id);
        return current?.state === 'running' && current.attempt === running.attempt &&
          this.writeStep(current, { signingBlocked });
      },
      saveExternalTask: progress => {
        const current = this.store.getStep(running.id);
        return current?.state === 'running' && this.writeStep(current,{externalTask:progress});
      },
      saveCiWait: ciWait => {
        const current = this.store.getStep(running.id);
        return (
          current?.state === 'running' && this.writeStep(current, { ciWait })
        );
      },
    };
    const executor =
      definition.type === 'until'
        ? untilExecutor
        : (this.executors[definition.type] ?? unavailableExecutor);
    const done = Promise.resolve()
      .then(() =>
        this.environmentPort
          ? undefined
          : terminalEnvironment.prepareFolder(execution.run.directory),
      )
      .then(async () => {
        execution.environment =
          this.environmentPort ??
          terminalEnvironment.host(execution.run.directory);
        execution.environmentTrust =
          run.workflow.source.scope === 'global' &&
          definition.source.scope === 'global'
            ? 'full'
            : ((await this.environmentTrust?.(execution.run).catch(
                () => 'restricted' as const,
              )) ?? 'full');
        return executor(execution);
      })
      .catch((): StepOutcome => ({
        kind: 'result',
        result: this.verdict(
          running,
          definition.type === 'action' ? 'error' : 'fail',
          'The step could not run on this host.',
          running.startedAt ?? this.timestamp(),
          this.timestamp(),
        ),
      }))
      .then(outcome => {
        if (controller.signal.reason === 'shutdown') return;
        if (!controller.signal.aborted)
          this.finishStep(running, outcome, execution);
        else this.finishStep(running, { kind: 'interrupted' });
      })
      .finally(() => {
        this.active.delete(running.id);
        if (!this.closed) this.track(this.advanceRun(run.id));
      });
    this.active.set(running.id, { runId: run.id, controller, done });
  }

  private linkStep(running: WorkflowStepRecord, sessionId: string): void {
    const current = this.store.getStep(running.id);
    if (
      current &&
      current.state === 'running' &&
      current.attempt === running.attempt
    )
      this.writeStep(current, { sessionId });
  }

  private finishStep(
    running: WorkflowStepRecord,
    outcome: StepOutcome,
    execution?: StepExecution,
  ): void {
    const current = this.store.getStep(running.id);
    if (
      !current ||
      current.state !== 'running' ||
      current.attempt !== running.attempt
    )
      return;
    if (outcome.kind === 'interrupted') {
      this.writeStep(current, { state: 'interrupted', result: null });
      return;
    }
    if (outcome.kind === 'awaiting-human') {
      this.awaitHuman(current, outcome, execution);
      return;
    }
    if (outcome.kind === 'skipped') {
      this.writeStep(current, {
        state: 'skipped',
        result: null,
        skip: {
          reason: bounded(outcome.reason, workflowLimits.skipReason),
          at: this.timestamp(),
        },
      });
      return;
    }
    const parsed = stepResultSchema.safeParse(filteredResult(outcome.result));
    const result = parsed.success
      ? parsed.data
      : this.verdict(
          current,
          current.type === 'action' ? 'error' : 'fail',
          'The step returned a result that could not be saved.',
          current.startedAt ?? this.timestamp(),
          this.timestamp(),
        );
    const state = VERDICT_STATES[result.status];
    const run = this.store.getRun(current.runId);
    const definition = run?.workflow.steps[current.index];
    if (
      run &&
      parsed.success &&
      outcome.kind === 'repeat' &&
      definition?.type === 'until'
    ) {
      this.repeatSequence(run, current, definition.repeat ?? [], result);
      return;
    }
    const retry = current.retry ?? 0;
    if (
      (run?.status === 'checking' || run?.status === 'awaiting-human') &&
      definition &&
      retry < definition.retries &&
      FAILED_STEP_STATES.includes(state) &&
      mayRetry(run, definition)
    ) {
      const now = this.clock.now();
      const backoff = definition.retry_backoff
        ? (parseDurationMs(definition.retry_backoff) ?? 0)
        : 0;
      const next = {
        ...nextAttempt(current, now.toISOString()),
        retry: retry + 1,
        ...(backoff > 0
          ? { retryAt: new Date(now.getTime() + backoff).toISOString() }
          : {}),
      };
      this.finishAndQueue(current, state, result, [next]);
      return;
    }
    this.finishAndQueue(current, state, result, []);
  }

  private repeatSequence(
    run: WorkflowRun,
    control: WorkflowStepRecord,
    repeat: readonly string[],
    result: StepResult,
  ): void {
    const iteration = (control.iteration ?? 1) + 1;
    const latest = [...latestAttempts(this.store.stepsForRun(run.id)).values()];
    const names = new Set([...repeat, control.name]);
    const now = this.timestamp();
    const next = latest
      .filter(step => names.has(step.name))
      .map(step => ({
        ...nextAttempt(step, now),
        iteration,
      }));
    this.finishAndQueue(control, 'passed', result, next);
  }

  private finishAndQueue(
    current: WorkflowStepRecord,
    state: WorkflowStepState,
    result: StepResult,
    queued: readonly WorkflowStepRecord[],
  ): void {
    const finished = {
      ...current,
      state,
      result,
      revision: current.revision + 1,
      updatedAt: this.timestamp(),
    };
    const written = this.store.transact(() => {
      if (!this.store.replaceStep(finished, current.revision)) return false;
      if (result.status === 'fail' && current.deliveredRules?.length) {
        const cited = new Set(result.evidence.map(item => item.rule));
        const keys = current.deliveredRules
          .filter(item => cited.has(item.id))
          .map(item => item.key);
        if (keys.length)
          this.ruleMetrics?.recordCitations(keys, result.finishedAt);
      }
      for (const step of queued)
        if (!this.store.insertStep(step)) throw new Error('Step row exists.');
      return true;
    });
    if (written) {
      this.emit({ type: 'workflow-step-changed', step: finished });
      for (const step of queued)
        this.emit({ type: 'workflow-step-changed', step });
    }
  }

  private awaitHuman(
    running: WorkflowStepRecord,
    gate: Extract<StepOutcome, { kind: 'awaiting-human' }>,
    execution?: StepExecution,
  ): void {
    for (let attempt = 0; attempt < 8; attempt++) {
      const step = this.store.getStep(running.id);
      const run = this.store.getRun(running.runId);
      if (!step || step.state !== 'running') return;
      if (!run || run.status !== 'checking') {
        this.writeStep(step, { state: 'interrupted', result: null });
        return;
      }
      const now = this.timestamp();
      const waiting: WorkflowStepRecord = {
        ...step,
        revision: step.revision + 1,
        state: 'awaiting-human',
        result: null,
        reviewId: gate.reviewId,
        reviewVersion: gate.reviewVersion,
        definitionChanges: gate.definitionChanges,
        ...(gate.decisionForm ? { decisionForm: gate.decisionForm } : {}),
        ...(gate.recommendation ? { recommendation: gate.recommendation } : {}),
        updatedAt: now,
      };
      const paused: WorkflowRun = {
        ...run,
        revision: run.revision + 1,
        status: 'awaiting-human',
        currentStepIndex: step.index,
        updatedAt: now,
      };
      if (!this.replaceBoth(waiting, step.revision, paused, run.revision))
        continue;
      const references = new Set(
        waiting.recommendation?.report?.references ?? [],
      );
      if (references.size)
        this.ruleMetrics?.recordCitations(
          waiting.deliveredRules
            ?.filter(item => references.has(item.id))
            .map(item => item.key) ?? [],
          waiting.updatedAt,
        );
      this.emit({ type: 'workflow-step-changed', step: waiting });
      this.emit({ type: 'workflow-run-changed', run: paused });
      if (
        execution &&
        this.autoDecide &&
        waiting.recommendation?.policyHash &&
        waiting.recommendation.outcome === 'would-approve'
      )
        this.track(
          this.autoDecide(execution, paused, waiting).catch(() => undefined),
        );
      return;
    }
    const step = this.store.getStep(running.id);
    if (step?.state === 'running')
      this.writeStep(step, { state: 'interrupted', result: null });
  }

  private replaceBoth(
    step: WorkflowStepRecord,
    stepRevision: number,
    run: WorkflowRun,
    runRevision: number,
  ): boolean {
    try {
      return this.store.transact(() => {
        if (!this.store.replaceStep(step, stepRevision)) return false;
        if (!this.store.replaceRun(run, runRevision))
          throw new Error('The run changed.');
        return true;
      });
    } catch {
      return false;
    }
  }

  private unmetNeed(
    definition: ResolvedStep,
    workflowScope: WorkflowRun['workflow']['source']['scope'],
  ): string | null {
    for (const need of definition.needs) {
      if (need === 'git-signing') continue;
      if (need === 'browser') {
        if (!this.browserSteps)
          return 'Browser steps are not available on this host';
        if (definition.type !== 'agent')
          return 'Only agent steps can use the browser';
        if (
          !this.projectBrowser() &&
          (definition.source.scope !== 'global' || workflowScope !== 'global')
        )
          return PROJECT_BROWSER_REFUSAL;
        continue;
      }
      const name = need.slice('env:'.length);
      if (this.environment[name] == null || this.environment[name] === '')
        return `Environment variable ${name} is not set on this computer`;
    }
    return null;
  }

  private verdict(
    step: WorkflowStepRecord,
    status: StepResult['status'],
    summary: string,
    startedAt: string,
    finishedAt: string,
  ): StepResult {
    return {
      name: step.name,
      type: step.type,
      phase: step.phase,
      status,
      summary: bounded(filterResultText(summary), 4000),
      evidence: [],
      outputs: {},
      startedAt,
      finishedAt,
      durationMs: Math.max(0, Date.parse(finishedAt) - Date.parse(startedAt)),
      cost: {
        usd: null,
        inputTokens: null,
        outputTokens: null,
        provider: null,
      },
      attempt: Math.max(step.attempt, 1),
    };
  }

  private writeRun(
    run: WorkflowRun,
    changes: Partial<
      Pick<
        WorkflowRun,
        | 'status'
        | 'attention'
        | 'finishedAt'
        | 'currentStepIndex'
        | 'semanticsVersion'
        | 'projectProfile'
        | 'triageStarted'
        | 'lane'
      >
    >,
  ): boolean {
    const next: WorkflowRun = {
      ...run,
      ...changes,
      revision: run.revision + 1,
      updatedAt: this.timestamp(),
    };
    if (!this.store.replaceRun(next, run.revision)) return false;
    this.emit({ type: 'workflow-run-changed', run: next });
    return true;
  }

  private writeStep(
    step: WorkflowStepRecord,
    changes: Partial<
      Pick<
        WorkflowStepRecord,
        'state' | 'result' | 'skip' | 'sessionId' | 'ciWait' | 'externalTask' | 'children' | 'signingBlocked'
      >
    >,
  ): boolean {
    const next: WorkflowStepRecord = {
      ...step,
      ...changes,
      revision: step.revision + 1,
      updatedAt: this.timestamp(),
    };
    if (!this.store.replaceStep(next, step.revision)) return false;
    this.emit({ type: 'workflow-step-changed', step: next });
    return true;
  }

  private ensureIdle(directory: string): void {
    if (this.store.activeRunForDirectory(directory))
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

  private timestamp(): string {
    return this.clock.now().toISOString();
  }

  private track(promise: Promise<unknown>): void {
    const settled = promise.catch(() => undefined);
    this.pending.add(settled);
    void settled.finally(() => this.pending.delete(settled));
  }
}

const RESUMABLE_STEP_STATES: readonly WorkflowStepState[] = [
  'interrupted',
  'failed',
  'error',
  'blocked',
];
const DEAD_TURN_STATES: readonly TurnState[] = [
  'failed',
  'stopped',
  'interrupted',
];

function resumeStatus(
  run: WorkflowRun,
  latest: ReadonlyMap<number, WorkflowStepRecord>,
  retrying: boolean,
  turn: (kind: 'plan' | 'implement') => TurnState,
): WorkflowRunStatus {
  const begun = (phase: StepPhase) =>
    phaseIndices(run.workflow, phase).some(index => latest.has(index));
  if (run.phase === 'pre-done' || run.phase === 'pre-push') return 'checking';
  if (!run.sessionId || run.manual)
    return run.phase && begun(run.phase) ? 'checking' : 'pending';
  if (turn('implement') !== 'none') return 'implementing';
  if (run.phase === 'plan' && begun('plan'))
    return retrying ||
      phaseIndices(run.workflow, 'plan').some(index => {
        const step = latest.get(index);
        return !step || !COMPLETE_STEP_STATES.includes(step.state);
      })
      ? 'checking'
      : 'implementing';
  if (turn('plan') !== 'none') return 'planning';
  return 'pending';
}

function nextAttempt(
  step: WorkflowStepRecord,
  now: string,
): WorkflowStepRecord {
  return {
    ...step,
    retry: undefined,
    retryAt: undefined,
    ciWait: undefined,
    signingBlocked: undefined,
    deliveredRules: undefined,
    children: undefined,
    id: randomUUID(),
    revision: 1,
    state: 'pending',
    attempt: step.attempt + 1,
    result: null,
    sessionId: null,
    reviewId: null,
    reviewVersion: null,
    skip: null,
    updatedAt: now,
    startedAt: null,
    decision: null,
    definitionChanges: [],
  };
}

function mayRetry(run: WorkflowRun, step: ResolvedStep): boolean {
  if (step.type === 'human' || step.type === 'session' || step.type === 'fan-out' || step.type === 'external-task') return false;
  if (step.idempotent || step.type === 'wait-ci' || step.type === 'probe')
    return true;
  if (step.type !== 'command' || hasExternalEffect(step)) return false;
  const before = new Set(ancestors(run.workflow.graph, step.name));
  return !run.workflow.steps.some(
    other =>
      other.type === 'human' &&
      (before.has(other.name) ||
        PHASE_RANK[other.phase] < PHASE_RANK[step.phase]),
  );
}

function precedingSteps(
  run: WorkflowRun,
  steps: readonly WorkflowStepRecord[],
  step: WorkflowStepRecord,
) {
  const visible = new Set(ancestors(run.workflow.graph, step.name));
  return [...latestAttempts(steps).values()].filter(
    other =>
      visible.has(other.name) ||
      PHASE_RANK[other.phase] < PHASE_RANK[step.phase],
  );
}

function pendingProbeFindings(
  run: WorkflowRun,
  steps: readonly WorkflowStepRecord[],
  step: WorkflowStepRecord,
): Evidence[] {
  const preceding = precedingSteps(run, steps, step);
  const addressed = new Set(
    preceding
      .filter(other => other.type === 'agent')
      .flatMap(other => other.result?.evidence.map(item => item.label) ?? []),
  );
  const pending = preceding
    .filter(other => other.type === 'probe')
    .flatMap(
      other =>
        other.result?.evidence.filter(item => !addressed.has(item.label)) ?? [],
    );
  if (pending.length <= 24) return pending;
  return [
    ...pending.slice(0, 23),
    {
      kind: 'text',
      label: `probe/${step.id}/overflow`,
      path: null,
      url: null,
      text: `${pending.length - 23} additional findings are listed on the upstream probe steps. Review the remaining changed files for the same categories of findings and give a disposition.`,
    },
  ];
}

function ancestorOutputs(
  run: WorkflowRun,
  steps: readonly WorkflowStepRecord[],
  step: WorkflowStepRecord,
): Map<string, Record<string, string>> {
  const outputs = new Map<string, Record<string, string>>();
  for (const other of precedingSteps(run, steps, step).sort(
    (left, right) => left.index - right.index,
  ))
    if (
      other.result &&
      (!conditionalGraph(run) || !other.skip) &&
      Object.keys(other.result.outputs).length > 0
    )
      outputs.set(other.name, other.result.outputs);
  return outputs;
}

function filteredResult(result: StepResult): StepResult {
  return {
    ...result,
    summary: filterResultText(result.summary).slice(0, 4000),
    evidence: result.evidence.map(item => ({
      ...item,
      label: filterResultText(item.label).slice(0, 120),
      text:
        item.text === null ? null : filterResultText(item.text).slice(0, 4000),
    })),
    outputs: Object.fromEntries(
      Object.entries(result.outputs).map(([key, value]) => [
        key,
        filterResultText(value).slice(0, 4000),
      ]),
    ),
  };
}

function definitionFailure(error: unknown): WorkflowRunError {
  if (!(error instanceof DefinitionError))
    return new WorkflowRunError(
      'unavailable',
      'The task spec could not be read. Verify the folder and try again.',
    );
  if (error.kind === 'cancelled' || error.kind === 'timeout')
    return new WorkflowRunError('unavailable', error.message);
  const issues = error.issues
    .filter(issue => issue.severity === 'error')
    .slice(0, 8)
    .map(
      issue =>
        `${issue.path}${issue.line ? `:${issue.line}` : ''}: ${issue.message}`,
    );
  return new WorkflowRunError(
    'invalid-request',
    bounded([error.message, ...issues].join('\n'), 4000),
  );
}
