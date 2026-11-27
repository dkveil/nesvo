import {
  isWorkerInterruptedByRestart,
  type Approval,
  type AutonomyRisk,
  type AutonomySubject,
  type Review,
  type ScheduledJob,
  type Session,
  type WorkflowStepRecord,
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

const modeName = (mode: Session['mode']) => mode.replace('-', ' ');
const approvalSummary = {
  command: 'Allowed a command',
  'file-change': 'Allowed a file change',
  tool: 'Allowed a tool call',
} as const;

export function sessionDecisions(
  session: Session,
  subject: AutonomySubject,
  held: boolean,
): PendingDecision[] {
  const decisions: PendingDecision[] = [];
  const { id: sessionId, runId } = session;
  if (session.status === 'running' && runId && !held) {
    for (const approval of session.pendingApprovals) {
      const automation = approval.automation;
      const risk = approvalRisk(
        approval,
        approval.directory ?? session.directory,
      );
      decisions.push({
        category: automation
          ? 'automation-outside-rules'
          : 'operation-approval',
        key: `approval/${sessionId}/${runId}/${approval.id}`,
        summary: approvalSummary[approval.kind],
        more: `${approval.title}\n${approval.label ?? approval.detail}`,
        subject,
        risk:
          risk === 'normal' &&
          automation &&
          (!automation.rule || automation.settings.length)
            ? 'escalated'
            : risk,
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
    }
    for (const delegation of session.delegations) {
      if (delegation.runId !== runId) continue;
      const input = { sessionId, runId, delegationId: delegation.id };
      if (delegation.status === 'pending')
        decisions.push({
          category: 'worker-proposal',
          key: `delegation/${sessionId}/${runId}/${delegation.id}`,
          summary: `Started worker "${delegation.title}"`,
          more: `${delegation.provider}, ${modeName(delegation.mode)}\n${delegation.task}`,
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
          summary: `Approved the plan of worker "${delegation.title}"`,
          more: delegation.plan,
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
      summary: 'Approved the plan',
      more: plan.text,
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
      summary: `Accepted ${parent.parentTitle} as coordinator`,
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
      summary: 'Delivered coordinator feedback',
      more: steering.text,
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
  return [...decisions, ...recoveryDecisions(session, subject)];
}

function recoveryDecisions(
  session: Session,
  subject: AutonomySubject,
): PendingDecision[] {
  const { id: sessionId, runId } = session;
  if (runId && session.parentId && isWorkerInterruptedByRestart(session)) {
    const key = `recovery/worker/${sessionId}/${runId}`;
    return [
      {
        category: 'recovery-continue',
        key,
        summary: `Continued worker "${session.title}" after the restart`,
        subject,
        fresh: true,
        request: {
          method: 'continue-worker',
          input: {
            sessionId: session.parentId,
            workerId: sessionId,
            interruptedRunId: runId,
            messageId: decisionId(key),
          },
        },
      },
    ];
  }
  const wait = session.coordinatorWait;
  if (
    !wait ||
    session.status !== 'interrupted' ||
    session.delegations.some(
      item =>
        item.runId === wait.runId &&
        [
          'pending',
          'planning',
          'plan-ready',
          'running',
          'interrupted',
        ].includes(item.status),
    )
  )
    return [];
  const key = `recovery/coordinator/${sessionId}/${wait.runId}`;
  return [
    {
      category: 'recovery-continue',
      key,
      summary: 'Continued the coordinator after the restart',
      subject,
      fresh: true,
      request: {
        method: 'continue-coordinator',
        input: {
          sessionId,
          waitRunId: wait.runId,
          messageId: decisionId(key),
        },
      },
    },
  ];
}

export function workerMergeDecision(
  worker: Session,
  review: Review | undefined,
  subject: AutonomySubject,
): PendingDecision[] {
  const { parentId, runId, worktree } = worker;
  if (
    !parentId ||
    !runId ||
    !worktree?.workerTargetBranch ||
    worktree.state !== 'active' ||
    ['running', 'stopping'].includes(worker.status) ||
    review?.runId !== runId ||
    review.status !== 'accepted'
  )
    return [];
  const target = { sessionId: parentId, workerId: worker.id };
  return [
    {
      category: 'worker-merge',
      key: `worker-merge/${worker.id}/${runId}`,
      summary: `Merged the branch of worker "${worker.title}"`,
      more: `Into ${worktree.workerTargetBranch}`,
      subject,
      prepare: async submit => {
        const read = await submit({
          method: 'worker-worktree',
          input: { ...target, action: 'read' },
        });
        if (
          read.type !== 'worker-worktree' ||
          !read.result.canMerge ||
          read.result.dirty ||
          read.result.resolved
        )
          return null;
        return {
          method: 'worker-worktree',
          input: {
            ...target,
            action: 'merge',
            expectedHead: read.result.head,
            expectedTargetHead: read.result.targetHead,
            confirmed: true,
          },
        };
      },
    },
  ];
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
      summary: `Accepted result version ${review.version}`,
      more: review.diff.files.length
        ? `${review.diff.files.length} changed ${review.diff.files.length === 1 ? 'file' : 'files'}`
        : null,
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
      summary: `Approved gate "${step.name}"`,
      more: `${workflow}${recommendation ? `\n${recommendation.reason}` : ''}`,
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
      summary: `Started automation "${job.name}"`,
      subject: { automationId: job.id, project: job.directory },
      request: {
        method: 'decide-scheduled-job-start',
        input: { id: job.id, pendingId: pending.id, decision: 'start' },
      },
    },
  ];
}
