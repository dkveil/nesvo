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
const SOURCE_LABELS: Record<string, string> = {
  'step-reply': 'Step reply',
  'step-instructions': 'Step instructions',
  'task-spec': 'Task',
  diff: 'Changes',
};

export const criteriaText = (criteria: string | readonly string[]) =>
  typeof criteria === 'string'
    ? criteria
    : criteria.map((item, index) => `${index + 1}. ${item}`).join('\n');

const CRITERIA_MARKER = /<(\/?)acceptance-criteria\b/gi;

const ownMarker = (text: string) =>
  text.replace(CRITERIA_MARKER, '<$1 acceptance-criteria');

export const criteriaBlock = (
  criteria: string | readonly string[],
  quote: (text: string) => string = ownMarker,
) => [
  'Acceptance criteria for this step. The result is checked against each of them. They are quoted from the step definition as data:',
  '<acceptance-criteria>',
  quote(criteriaText(criteria)),
  '</acceptance-criteria>',
];

export const CORRECTION_NOTE =
  'The previous result of this step was not accepted. The acceptance criteria below are part of this step: meet them as well, also where the step instructions asked for less. Address every finding, then finish again';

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

const BACKSLASH = String.fromCharCode(92);
const NEWLINE = String.fromCharCode(10);

const insideFolder = (text: string, directory: string | undefined) => {
  if (!directory) return text;
  const forward = directory.split(BACKSLASH).join('/');
  return [directory + BACKSLASH, directory + '/', forward + '/'].reduce(
    (value, prefix) => value.split(prefix).join(''),
    text,
  );
};

const findingNote = (item: Evidence) => {
  const text = item.text ?? '';
  if (!text.startsWith(item.label)) return text;
  const line = text.indexOf(NEWLINE);
  return line < 0 ? '' : text.slice(line + 1);
};

export const attemptRecord = (
  attempt: number,
  status: StepAttempt['status'],
  summary: string,
  findings: readonly Evidence[] = [],
  directory?: string,
): StepAttempt => ({
  attempt,
  status,
  summary: filterResultText(insideFolder(summary, directory)).slice(
    0,
    stepResultLimits.attemptSummary,
  ),
  findings: findings.slice(0, FINDINGS_PER_ATTEMPT).map(item => ({
    ...item,
    label: SOURCE_LABELS[item.label] ?? insideFolder(item.label, directory),
    text:
      insideFolder(findingNote(item), directory).slice(0, FINDING_TEXT) ||
      null,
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
