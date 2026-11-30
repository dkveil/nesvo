import {
  type DesktopSession as Session,
  pendingStageQuestion,
  pendingTurnQuestion,
  routesToInbox,
} from '@nesvo/contracts';
import type { useInboxGateRules } from '@/widgets/review-inbox/use-inbox-gate-rules';
import {
  resolveDecisionRoute,
  type useInboxItems,
} from '@/features/inbox-rules';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';

type GetInboxRouteInput = {
  store: WorkspaceStore;
  inboxRules: ReturnType<typeof useInboxItems>;
};

export function getInboxRoute({ store, inboxRules }: GetInboxRouteInput) {
  const routeOf = (session: Session) =>
    resolveDecisionRoute(
      session,
      store.groups(session.hostId),
      inboxRules.defaultRoute(session.hostId),
    );
  return { routeOf };
}

type PendingActionInputs = {
  store: WorkspaceStore;
  inboxGateRules: ReturnType<typeof useInboxGateRules>;
  inboxRules: ReturnType<typeof useInboxItems>;
  automations: WorkspaceAutomations;
  routeOf: (session: Session) => 'inbox' | 'parent' | 'both';
};

export function countPendingActions({
  store,
  inboxGateRules,
  inboxRules,
  automations,
  routeOf,
}: PendingActionInputs) {
  return (
    store.reviews.filter(
      review =>
        review.status === 'pending' && routesToInbox(review.route ?? 'inbox'),
    ).length +
    inboxGateRules.rows.filter(({ proposal }) => proposal.status === 'pending')
      .length +
    inboxRules.items.filter(
      item => item.status === 'pending' && routesToInbox(item.route),
    ).length +
    automations.jobs.filter(job => job.pendingStart).length +
    store.sessions.reduce((count, session) => {
      const question = pendingTurnQuestion(session);
      const route = routeOf(session);
      const holdsOperation = inboxRules.items.some(
        item =>
          item.status === 'pending' &&
          item.binding === 'provider' &&
          item.sessionId === session.id &&
          item.hostId === session.hostId,
      );
      return (
        count +
        Number(!!session.parentRequest) +
        Number(!!session.coordinatorWait) +
        Number(!!question && routesToInbox(question.route)) +
        Number(
          !!pendingStageQuestion(session) &&
            routesToInbox(session.questionRouteOverride ?? route),
        ) +
        Number(session.plan?.status === 'plan-ready' && routesToInbox(route)) +
        (session.status === 'running' &&
        session.runId &&
        routesToInbox(route) &&
        !holdsOperation
          ? session.pendingApprovals.length +
            session.delegations.filter(
              item => item.runId === session.runId && item.status === 'pending',
            ).length
          : 0)
      );
    }, 0)
  );
}
