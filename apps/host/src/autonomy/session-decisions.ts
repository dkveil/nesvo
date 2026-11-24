import type {
  Approval,
  AutonomyRisk,
  AutonomySubject,
  Review,
  ScheduledJob,
  Session,
  WorkflowStepRecord,
} from '@nesvo/contracts';
import {
  analyzeClaudeBash,
  DESTRUCTIVE_CALL_REASON,
} from '../providers/claude-bash-rule';
import type { LoopbackRequest, LoopbackSubmit } from './loopback';
import { decisionId, type AutonomyDecision } from './service';

export type PendingDecision = AutonomyDecision & {
  request?: LoopbackRequest;
  prepare?: (submit: LoopbackSubmit) => Promise<LoopbackRequest | null>;
  open?: string;
  fresh?: boolean;
};

export function approvalRisk(
  approval: Pick<Approval, 'kind' | 'detail' | 'allowRuleReason'>,
  directory: string,
): AutonomyRisk {
  if (approval.allowRuleReason === DESTRUCTIVE_CALL_REASON)
    return 'destructive';
  if (approval.kind !== 'command') return 'normal';
  const command = approval.detail.split('\n\n')[0] ?? '';
  const analysis = analyzeClaudeBash(command, directory, () => directory);
  return 'reason' in analysis && analysis.reason === DESTRUCTIVE_CALL_REASON
    ? 'destructive'
    : 'normal';
}

const brief = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 80);
const modeName = (mode: Session['mode']) => mode.replace('-', ' ');

export function sessionDecisions(
  session: Session,
  subject: AutonomySubject,
  held: boolean,
): PendingDecision[] {
  const decisions: PendingDecision[] = [];
  const { id: sessionId, runId } = session;
  if (session.status === 'running' && runId && !held) {
    for (const approval of session.pendingApprovals)
      decisions.push({
        category: 'operation-approval',
        key: `approval/${sessionId}/${runId}/${approval.id}`,
        summary: `${approval.title}: ${brief(
          (approval.label ?? approval.detail)
            .split(session.directory)
            .join('.'),
        )}`,
        subject,
        risk: approvalRisk(approval, approval.directory ?? session.directory),
        request: {
          method: 'respond-approval',
          input: {
            sessionId,
            runId,
            requestId: approval.id,
            decision: 'accept',
            ...(approval.fingerprint
              ? { fingerprint: approval.fingerprint }
              : {}),
          },
        },
      });
    for (const delegation of session.delegations) {
      if (delegation.runId !== runId) continue;
      const input = { sessionId, runId, delegationId: delegation.id };
      if (delegation.status === 'pending')
        decisions.push({
          category: 'worker-proposal',
          key: `delegation/${sessionId}/${runId}/${delegation.id}`,
          summary: `Worker "${delegation.title}" (${delegation.provider}, ${modeName(delegation.mode)})`,
          subject,
          request: {
            method: 'decide-delegation',
            input: { ...input, decision: 'accept' },
          },
        });
      if (delegation.status === 'plan-ready')
        decisions.push({
          category: 'plan-approval',
          key: `worker-plan/${sessionId}/${runId}/${delegation.id}/${delegation.planRound}`,
          summary: `Plan of worker "${delegation.title}"`,
          subject,
          request: {
            method: 'decide-worker-plan',
            input: { ...input, decision: 'accept' },
          },
        });
    }
  }
  const plan = session.plan;
  if (plan?.status === 'plan-ready' && session.role !== 'worker') {
    const key = `plan/${sessionId}/${plan.id}/${plan.round}`;
    decisions.push({
      category: 'plan-approval',
      key,
      summary: 'Session plan',
      subject,
      request: {
        method: 'decide-session-plan',
        input: {
          sessionId,
          planId: plan.id,
          decisionId: decisionId(key),
          decision: 'accept',
          via: 'desktop',
        },
      },
    });
  }
  const parent = session.parentRequest;
  if (parent)
    decisions.push({
      category: 'worker-proposal',
      key: `parent/${sessionId}/${parent.id}`,
      summary: `${parent.parentTitle} asks to coordinate this session`,
      subject,
      request: {
        method: 'decide-session-parent',
        input: { sessionId, requestId: parent.id, decision: 'accept' },
      },
    });
  for (const steering of session.steeringRequests ?? []) {
    if (session.status !== 'running' || steering.runId !== runId) continue;
    const key = `steering/${sessionId}/${steering.runId}/${steering.id}`;
    decisions.push({
      category: 'session-control',
      key,
      summary: `Coordinator feedback: ${brief(steering.text)}`,
      subject,
      request: {
        method: 'decide-child-steering',
        input: {
          sessionId,
          expectedRunId: steering.runId,
          requestId: steering.id,
          actionId: decisionId(key),
          decision: 'accept',
        },
      },
    });
  }
  return decisions;
}

export function reviewDecision(
  review: Review,
  subject: AutonomySubject,
  gated: boolean,
): PendingDecision[] {
  if (review.status !== 'pending' || gated) return [];
  const key = `review/${review.id}/${review.version}`;
  return [
    {
      category: 'result-acceptance',
      key,
      summary: `Result version ${review.version}`,
      subject,
      request: {
        method: 'decide-review',
        input: {
          reviewId: review.id,
          version: review.version,
          decisionId: decisionId(key),
          decision: 'accept',
          feedback: '',
        },
      },
    },
  ];
}

export function gateDecision(
  step: WorkflowStepRecord,
  workflow: string,
  subject: AutonomySubject,
): PendingDecision[] {
  if (step.type !== 'human' || step.state !== 'awaiting-human') return [];
  const key = `gate/${step.runId}/${step.id}/${step.attempt}/${step.reviewVersion ?? 0}`;
  const form = step.decisionForm?.form;
  const typed = !!form && form.kind !== 'binary';
  const recommendation = step.recommendation;
  return [
    {
      category: 'workflow-gate',
      key,
      summary: `Gate "${step.name}" of ${workflow}`,
      subject,
      risk:
        recommendation?.outcome === 'needs-approval' ? 'escalated' : 'normal',
      answer: recommendation
        ? 'Approve, following the recorded recommendation'
        : 'Approve',
      ...(typed
        ? { open: 'This gate needs an answer only you can give.' }
        : {}),
      request: {
        method: 'decide-workflow-gate',
        input: {
          runId: step.runId,
          stepId: step.id,
          reviewId: step.reviewId,
          version: step.reviewVersion,
          decisionId: decisionId(key),
          decision: 'accept',
          comment: recommendation
            ? 'Resolved automatically, following the recorded recommendation.'
            : 'Resolved automatically.',
        },
      },
    },
  ];
}

export function automationDecision(job: ScheduledJob): PendingDecision[] {
  const pending = job.pendingStart;
  if (!pending) return [];
  return [
    {
      category: 'automation-start',
      key: `automation-start/${job.id}/${pending.id}`,
      summary: `Start of automation "${job.name}"`,
      subject: { automationId: job.id, project: job.directory },
      request: {
        method: 'decide-scheduled-job-start',
        input: { id: job.id, pendingId: pending.id, decision: 'start' },
      },
    },
  ];
}
