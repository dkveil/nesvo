import type {
  AllowPattern,
  ConfigurationPendingDecision,
} from '@nesvo/contracts';
import {
  configurationText,
  ConfigurationRefusal,
} from './workflows/configuration-changes';
import type { ConfigurationPendingDecisions } from './configuration-devices';
import { InboxRuleError, type InboxRules } from './inbox-rules/service';
import { SessionError, type SessionService } from './sessions/service';
import type { ExternalSessionIngress } from './external-session-ingress';
import { HUMAN_ONLY } from './workflows/gates';

const text = (value: string, limit = 400) =>
  configurationText(value).slice(0, limit);

export function allowPatternBody(rule: AllowPattern) {
  const prefix = rule.tool + '(';
  const body =
    rule.pattern.startsWith(prefix) && rule.pattern.endsWith(')')
      ? rule.pattern.slice(prefix.length, -1)
      : rule.pattern;
  return rule.tool === 'WebFetch' ? body.replace(/^domain:/, '') : body;
}

function refused(error: unknown): never {
  if (error instanceof InboxRuleError || error instanceof SessionError)
    throw new ConfigurationRefusal(
      error.code === 'busy' ? 'busy' : 'invalid-request',
      error.message,
    );
  throw error;
}

export function configurationPendingDecisions(
  sessions: SessionService,
  inbox: InboxRules,
  external: ExternalSessionIngress,
  refuseGateDecision: (input: {
    runId: string;
    stepId: string;
    actionId: string;
    deviceId: string;
  }) => void,
  checkExternalAnswer: (
    itemId: string,
    deviceId: string,
    actionId: string,
  ) => void,
): ConfigurationPendingDecisions {
  return {
    list() {
      const items: ConfigurationPendingDecision[] = inbox
        .items()
        .filter(item => item.status === 'pending')
        .map(item => ({
          kind: 'inbox-item',
          itemId: item.id,
          sessionId: item.sessionId,
          title: text(item.subject),
          decisions:
            item.binding === 'external'
              ? ['answer']
              : item.action === 'hold'
                ? ['approve', 'decline']
                : item.action === 'ask'
                  ? ['answer', 'dismiss']
                  : ['dismiss'],
          options: item.options.map(option => text(option)),
          createdAt: item.createdAt,
        }));
      const approvals: ConfigurationPendingDecision[] = sessions
        .list()
        .flatMap(session =>
          session.runId
            ? session.pendingApprovals.map(approval => ({
                kind: 'operation-approval' as const,
                sessionId: session.id,
                runId: session.runId!,
                requestId: approval.id,
                fingerprint: approval.fingerprint ?? null,
                sessionTitle: text(session.title),
                summary: text(approval.title),
              }))
            : [],
        );
      return [...approvals, ...items];
    },
    async answer(answer, device) {
      if (answer.kind === 'workflow-gate') {
        refuseGateDecision({
          runId: answer.runId,
          stepId: answer.stepId,
          actionId: answer.actionId,
          deviceId: device.id,
        });
        throw new ConfigurationRefusal('unauthorized', HUMAN_ONLY);
      }
      if (answer.kind === 'operation-approval') {
        const session = sessions.snapshot(answer.sessionId);
        const approval = session?.pendingApprovals.find(
          item => item.id === answer.requestId,
        );
        if (!session || session.runId !== answer.runId || !approval)
          throw new ConfigurationRefusal(
            'conflict',
            'This operation is no longer pending for that run.',
          );
        if (approval.fingerprint && approval.fingerprint !== answer.fingerprint)
          throw new ConfigurationRefusal(
            'conflict',
            'The operation changed. Read pending decisions again.',
          );
        try {
          sessions.respondApproval({
            sessionId: answer.sessionId,
            runId: answer.runId,
            requestId: answer.requestId,
            decision: answer.decision,
            fingerprint: answer.fingerprint,
          });
        } catch (error) {
          refused(error);
        }
        return {
          subject: `${text(session.title, 120)}: ${text(approval.title, 160)}`,
          answer: answer.decision,
        };
      }
      const pending = inbox.items().find(item => item.id === answer.itemId);
      if (pending?.status !== 'pending')
        throw new ConfigurationRefusal(
          'conflict',
          'This Inbox item is no longer pending.',
        );
      checkExternalAnswer(answer.itemId, device.id, answer.actionId);
      const item = await inbox
        .decide({
          itemId: answer.itemId,
          decision: answer.decision,
          option: answer.option,
          via: 'configuration-device',
        })
        .catch(refused);
      if (item.binding === 'external' && item.answer)
        external.decideInbox(item.id, item.answer);
      return {
        subject: text(item.subject, 300),
        answer: answer.option ?? answer.decision,
      };
    },
  };
}
