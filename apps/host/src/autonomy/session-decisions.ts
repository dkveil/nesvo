import type {
  Approval,
  AutonomyRisk,
  AutonomySubject,
  Session,
} from '@nesvo/contracts';
import {
  analyzeClaudeBash,
  DESTRUCTIVE_CALL_REASON,
} from '../providers/claude-bash-rule';
import type { LoopbackRequest } from './loopback';
import type { AutonomyDecision } from './service';

export type PendingDecision = AutonomyDecision & {
  request: LoopbackRequest;
  open?: string;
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

const brief = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 160);

export function sessionDecisions(
  session: Session,
  subject: AutonomySubject,
  held: boolean,
): PendingDecision[] {
  const decisions: PendingDecision[] = [];
  const { id: sessionId, runId, title } = session;
  if (session.status === 'running' && runId && !held) {
    for (const approval of session.pendingApprovals)
      decisions.push({
        category: 'operation-approval',
        key: `approval/${sessionId}/${runId}/${approval.id}`,
        summary: `${approval.title} in ${title}: ${brief(approval.label ?? approval.detail)}`,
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
          summary: `Worker "${delegation.title}" proposed by ${title} (${delegation.provider}, ${delegation.mode})`,
          subject,
          request: {
            method: 'decide-delegation',
            input: { ...input, decision: 'accept' },
          },
        });
    }
  }
  const parent = session.parentRequest;
  if (parent)
    decisions.push({
      category: 'worker-proposal',
      key: `parent/${sessionId}/${parent.id}`,
      summary: `${parent.parentTitle} asks to coordinate ${title}`,
      subject,
      request: {
        method: 'decide-session-parent',
        input: { sessionId, requestId: parent.id, decision: 'accept' },
      },
    });
  return decisions;
}
