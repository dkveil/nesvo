import { useState, type Dispatch, type SetStateAction } from 'react';
import type {
  DesktopReview as Review,
  DesktopSession as Session,
  PullRequestReference,
} from '@nesvo/contracts';
import { providerModes } from '@/entities/session';
import { hostKey } from '@/shared/lib/host-key';
import { useInboxGateRules } from '@/widgets/review-inbox/use-inbox-gate-rules';
import { useInboxItems, type HostedInboxItem } from '@/features/inbox-rules';
import { useStageDecisions } from '@/widgets/session-stages';
import { desktopApi } from '../../use-sessions';
import type { PullRequestTarget } from '@/entities/pull-request';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseInboxStateInput = {
  store: WorkspaceStore;
};

export function useInboxState({ store }: UseInboxStateInput) {
  const [inboxLink, setInboxLink] = useState<{
    hostId: string;
    id: string;
  } | null>(null);
  const inboxRules = useInboxItems(store.computers);
  const inboxGateRules = useInboxGateRules(store.computers);
  const parentStages = useStageDecisions({
    api: desktopApi,
    merge: sessions => store.merge(sessions),
    isEnabled: session =>
      !store.loading && !store.error && store.hostReady(session.hostId),
    modesFor: session =>
      providerModes(
        session.provider,
        store.providerStates(session.hostId)[session.provider].status,
      ),
    via: 'parent',
  });
  return { inboxLink, setInboxLink, inboxRules, inboxGateRules, parentStages };
}

type CreateInboxActionsInput = {
  guardEditor: (proceed: () => void) => void;
  selectNow: (id: string, targetId?: string) => void;
  setPanel: Dispatch<
    SetStateAction<
      | 'diff'
      | 'files'
      | 'skills'
      | 'pull-request'
      | 'changes'
      | 'terminal'
      | 'details'
      | 'context'
      | 'child-work'
      | null
    >
  >;
  openPullRequestSurface: (target: PullRequestTarget) => void;
  openDiff: (reviewId: string, path?: string) => void;
  store: WorkspaceStore;
};

export function createInboxActions({
  guardEditor,
  selectNow,
  setPanel,
  openPullRequestSurface,
  openDiff,
  store,
}: CreateInboxActionsInput) {
  const openRuleChanges = (item: HostedInboxItem) => {
    if (!item.sessionId) return;
    const key = hostKey(item.sessionId, item.hostId);
    guardEditor(() => {
      selectNow(key);
      setPanel('changes');
    });
  };
  const openRulePullRequest = (
    item: HostedInboxItem,
    reference: PullRequestReference,
  ) => openPullRequestSurface({ hostId: item.hostId, reference });
  const openInboxDiff = (review: Review) =>
    guardEditor(() => {
      selectNow(hostKey(review.sessionId, review.hostId));
      openDiff(review.id);
    });
  const replyToQuestion = async (
    session: Session,
    runId: string,
    text: string,
    messageId: string,
  ) => {
    store.merge([
      await desktopApi(session.hostId).sendMessage({
        sessionId: session.id,
        messageId,
        text,
        replyToRunId: runId,
      }),
    ]);
  };
  return {
    openRuleChanges,
    openRulePullRequest,
    openInboxDiff,
    replyToQuestion,
  };
}
