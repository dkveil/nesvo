import { useMemo } from 'react';
import {
  type DesktopReview as Review,
  type DesktopSession as Session,
  pendingStageQuestion,
  pendingTurnQuestion,
} from '@nesvo/contracts';
import { sessionFilterKeys, type SessionFilterKeys } from '@/entities/session';
import { hostKey } from '@/shared/lib/host-key';
import type { useInboxGateRules } from '@/widgets/review-inbox/use-inbox-gate-rules';
import type { useInboxItems } from '@/features/inbox-rules';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type GetSessionAttentionInput = {
  selected: Session | undefined;
  filterKeys: SessionFilterKeys;
  selectedKey: string;
  selectedReviews: Review[];
};

export function getSessionAttention({
  selected,
  filterKeys,
  selectedKey,
  selectedReviews,
}: GetSessionAttentionInput) {
  const sessionAttention =
    selected && filterKeys['needs-me'].has(selectedKey)
      ? pendingStageQuestion(selected) || pendingTurnQuestion(selected)
        ? 'Question for you'
        : selectedReviews.some(review => review.status === 'pending')
          ? 'Result to review'
          : 'Decision needed'
      : '';
  return { sessionAttention };
}

type UseSessionFilterKeysInput = {
  store: WorkspaceStore;
  inboxRules: ReturnType<typeof useInboxItems>;
  inboxGateRules: ReturnType<typeof useInboxGateRules>;
};

export function useSessionFilterKeys({
  store,
  inboxRules,
  inboxGateRules,
}: UseSessionFilterKeysInput) {
  const filterKeys = useMemo(
    () =>
      sessionFilterKeys(
        store.sessions,
        store.reviews,
        store.workflowRuns,
        new Set([
          ...inboxRules.items.flatMap(item =>
            item.status === 'pending' &&
            item.action !== 'notify' &&
            item.sessionId
              ? [hostKey(item.sessionId, item.hostId)]
              : [],
          ),
          ...inboxGateRules.rows.flatMap(({ hostId, proposal }) =>
            proposal.status === 'pending'
              ? [hostKey(proposal.taskSessionId ?? proposal.sessionId, hostId)]
              : [],
          ),
        ]),
      ),
    [
      store.sessions,
      store.reviews,
      store.workflowRuns,
      inboxRules.items,
      inboxGateRules.rows,
    ],
  );
  return { filterKeys };
}
