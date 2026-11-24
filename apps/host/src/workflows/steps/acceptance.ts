import {
  stepResultLimits,
  type Evidence,
  type StepAttempt,
} from '@nesvo/contracts';
import { filterResultText } from '../evidence';
import type { StepExecution } from '../runner';

const REPLY_CONTEXT = 6000;
const FINDINGS_PER_ATTEMPT = 8;
const FINDING_TEXT = 600;

export const criteriaText = (criteria: string | readonly string[]) =>
  typeof criteria === 'string'
    ? criteria
    : criteria.map((item, index) => `${index + 1}. ${item}`).join('\n');

export function verifierExecution(
  execution: StepExecution,
  sessionId: string,
  reply: string,
): StepExecution {
  const { definition, run } = execution;
  const verifier = definition.verifier;
  const fresh =
    !!verifier &&
    (verifier.runs_in === 'new' ||
      !!verifier.provider ||
      !!verifier.model ||
      !!verifier.effort);
  return {
    ...execution,
    run: { ...run, sessionId },
    definition: {
      ...definition,
      runs_in: fresh ? 'new' : undefined,
      mode: undefined,
      provider: fresh ? verifier.provider : undefined,
      model: fresh ? verifier.model : undefined,
      effort: fresh ? verifier.effort : undefined,
      directory: undefined,
      repository: undefined,
      worktree: undefined,
      browser: undefined,
      session_control: undefined,
      criteria: undefined,
      verifier: undefined,
      attempts: undefined,
      outputs: undefined,
      commands: undefined,
      prompt_skill: undefined,
      skill: null,
      skills: [],
      needs: [],
      body: [
        'Check the result of this step against these acceptance criteria. Report one evidence item per criterion. Return fail when any criterion is not met.',
        '',
        criteriaText(definition.criteria ?? ''),
      ].join('\n'),
    },
    stepReply: reply.slice(0, REPLY_CONTEXT) || '(no reply)',
    link: () => undefined,
  };
}

export const attemptRecord = (
  attempt: number,
  status: StepAttempt['status'],
  summary: string,
  findings: readonly Evidence[] = [],
): StepAttempt => ({
  attempt,
  status,
  summary: filterResultText(summary).slice(0, stepResultLimits.attemptSummary),
  findings: findings.slice(0, FINDINGS_PER_ATTEMPT).map(item => ({
    ...item,
    text: item.text?.slice(0, FINDING_TEXT) ?? null,
  })),
});

export const findingsText = (
  summary: string,
  findings: readonly Evidence[],
) =>
  [
    summary,
    ...findings
      .slice(0, FINDINGS_PER_ATTEMPT)
      .map(item => `- ${item.label}: ${item.text ?? ''}`),
  ].join('\n');
