import {
  workflowLimits,
  type WorkflowStepRecord,
  type Review,
  type GateRecommendation,
  type StepResult,
} from '@nesvo/contracts';
import type { StepExecution, StepExecutor } from '../runner';

export const STALE_GATE_RESULT_BLOCK =
  'The latest result of this task was already decided outside its gate';

const DEFINITION_ROOTS = ['.agents/workflows/', '.agents/tasks/'] as const;
const BINDABLE_REVIEWS: readonly Review['status'][] = ['pending', 'accepted'];

export type GateReviews = {
  latest: (sessionId: string) => Review | undefined;
  recommend?: (
    execution: StepExecution,
    review: Review | undefined,
  ) => Promise<GateRecommendation | undefined>;
};

export const definitionChanges = (review: Review | undefined): string[] =>
  (review?.diff.files ?? [])
    .map(file => file.path.replaceAll('\\', '/'))
    .filter(path =>
      DEFINITION_ROOTS.some(root =>
        path
          .replace(/^(\.\/)+/, '')
          .toLowerCase()
          .startsWith(root),
      ),
    )
    .slice(0, workflowLimits.definitionChanges);

const blocked = (step: WorkflowStepRecord, summary: string, at: string) => ({
  kind: 'result' as const,
  result: {
    name: step.name,
    type: step.type,
    phase: step.phase,
    status: 'blocked',
    summary,
    evidence: [],
    outputs: {},
    startedAt: step.startedAt ?? at,
    finishedAt: at,
    durationMs: Math.max(0, Date.parse(at) - Date.parse(step.startedAt ?? at)),
    cost: { usd: null, inputTokens: null, outputTokens: null, provider: null },
    attempt: Math.max(step.attempt, 1),
  } satisfies StepResult,
});

export const createHumanExecutor =
  (reviews: GateReviews): StepExecutor =>
  async execution => {
    const { run, step, now, definition } = execution;
    const at = now().toISOString();
    const review = run.sessionId && !run.manual ? reviews.latest(run.sessionId) : undefined;
    if (review && !BINDABLE_REVIEWS.includes(review.status))
      return Promise.resolve(blocked(step, STALE_GATE_RESULT_BLOCK, at));
    if (
      definition.decision?.kind === 'files' &&
      (!review ||
        review.diff.status !== 'complete' ||
        !review.diff.fingerprint ||
        !review.diff.files.length)
    )
      return Promise.resolve(
        blocked(
          step,
          'File approval requires a complete saved diff with changed files.',
          at,
        ),
      );
    const decisionForm = definition.decision && {
      form: definition.decision,
      ...(definition.decision.kind === 'files'
        ? { files: review?.diff.files.map(file => file.path) ?? [] }
        : {}),
    };
    const recommendation = await reviews.recommend?.(execution, review);
    return {
      kind: 'awaiting-human',
      ...(recommendation ? { recommendation } : {}),
      ...(decisionForm ? { decisionForm } : {}),
      reviewId: review?.id ?? null,
      reviewVersion: review?.version ?? null,
      definitionChanges: definitionChanges(review),
    };
  };
