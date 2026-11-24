import {
  isWorkflowChildTemplate,
  type WorkflowChildLimits,
  type WorkflowChildSession,
} from './children';
import {
  classifyCommandPrefix,
  commandClassLabels,
  commandPrefixWords,
  lowersGuard,
} from './command-effects';
import { hasExternalEffect, looksExternal, type GraphStep } from './graph';

export const REVIEW_FLAG_KINDS = [
  'local-override',
  'waived-gate',
  'state-changing-command',
  'templated-authority',
  'full-access',
] as const;
export type ReviewFlagKind = (typeof REVIEW_FLAG_KINDS)[number];
export type ReviewFlag = {
  kind: ReviewFlagKind;
  step: string;
  message: string;
};

export type ReviewFlagStep = Pick<
  GraphStep,
  'type' | 'effect' | 'explicitLocalEffect' | 'body' | 'waive_human_gate'
> & {
  name: string;
  commands?: readonly string[] | undefined;
  session?: Pick<WorkflowChildSession, 'provider' | 'mode'> | undefined;
  mode?: string | undefined;
};
export type ReviewFlagWorkflow = {
  waive_human_gates?: true | undefined;
  child_limits?: WorkflowChildLimits | undefined;
};

const TEMPLATED_FIELDS = [
  ['provider', 'providers'],
  ['mode', 'modes'],
] as const;

export const REVIEW_FLAG_PREFIX = 'Review: ';

export function stepReviewFlags(
  step: ReviewFlagStep,
  workflow: ReviewFlagWorkflow = {},
): ReviewFlag[] {
  const flags: ReviewFlag[] = [];
  const add = (kind: ReviewFlagKind, message: string) =>
    flags.push({ kind, step: step.name, message });
  const shell = step.type === 'command' || step.type === 'action';
  if (shell && step.explicitLocalEffect && looksExternal(step.body))
    add(
      'local-override',
      `Step "${step.name}" declares effect: local, which overrides the external-effect check for the commands in its body.`,
    );
  if (
    hasExternalEffect(step) &&
    (step.waive_human_gate || workflow.waive_human_gates)
  )
    add(
      'waived-gate',
      `Step "${step.name}" has an external effect and may run without a human gate upstream because ${step.waive_human_gate ? 'the step sets waive_human_gate' : 'the workflow sets waive_human_gates'}.`,
    );
  for (const prefix of step.commands ?? []) {
    const effect = classifyCommandPrefix(commandPrefixWords(prefix));
    if (lowersGuard(effect))
      add(
        'state-changing-command',
        `Step "${step.name}" lets its agent run "${prefix}", which ${commandClassLabels[effect]}.`,
      );
  }
  for (const [field, limit] of TEMPLATED_FIELDS) {
    const value = step.session?.[field];
    if (!value || !isWorkflowChildTemplate(value)) continue;
    const allowed = workflow.child_limits?.[limit];
    add(
      'templated-authority',
      allowed
        ? `Step "${step.name}" takes the child ${field} from a template; child_limits.${limit} allows ${allowed.join(', ')}.`
        : `Step "${step.name}" takes the child ${field} from a template; without child_limits.${limit} any ${field} valid on this computer is accepted.`,
    );
  }
  if (step.session?.mode === 'full-access' || step.mode === 'full-access')
    add(
      'full-access',
      `Step "${step.name}" uses Full access, which needs Allow Full access mode in Settings on the computer that runs it and a confirmation for its session.`,
    );
  return flags;
}
