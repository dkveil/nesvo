import {
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import type { DesktopSession as Session } from '@nesvo/contracts';
import { entityKey } from '@/shared/lib/host-key';
import { desktopApi } from '../use-sessions';
import {
  pullRequestsUnavailableReason,
  sameReference,
  type PullRequestTarget,
} from '@/entities/pull-request';
import type { PullRequestPanelLayout } from '@/widgets/pull-request';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

export function usePullRequestState() {
  const [pullRequestHandoff, setPullRequestHandoff] = useState<Session | null>(
    null,
  );
  const [pullRequestTarget, setPullRequestTarget] =
    useState<PullRequestTarget | null>(null);
  const [pullRequestLayout, setPullRequestLayout] =
    useState<PullRequestPanelLayout>('surface');
  return {
    pullRequestHandoff,
    setPullRequestHandoff,
    pullRequestTarget,
    setPullRequestTarget,
    pullRequestLayout,
    setPullRequestLayout,
  };
}

type CreatePullRequestNavigationInput = {
  diffTrigger: RefObject<HTMLElement | null>;
  panelTrigger: () => HTMLElement | null;
  setPullRequestTarget: Dispatch<SetStateAction<PullRequestTarget | null>>;
  setPullRequestLayout: Dispatch<SetStateAction<PullRequestPanelLayout>>;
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
  openPullRequestsNow: (handoff?: Session | null) => void;
  selected: Session | undefined;
};

export function createPullRequestNavigation({
  diffTrigger,
  panelTrigger,
  setPullRequestTarget,
  setPullRequestLayout,
  setPanel,
  openPullRequestsNow,
  selected,
}: CreatePullRequestNavigationInput) {
  const openPullRequest = (
    target: PullRequestTarget,
    layout: PullRequestPanelLayout = 'surface',
  ) => {
    diffTrigger.current = panelTrigger();
    setPullRequestTarget(target);
    setPullRequestLayout(layout);
    setPanel('pull-request');
  };
  const reviewPullRequest = (target: PullRequestTarget) =>
    openPullRequest(target, 'session');
  const openPullRequestSurface = (target: PullRequestTarget) => {
    openPullRequestsNow(selected ?? null);
    setPullRequestTarget(target);
    setPullRequestLayout('surface');
    setPanel('pull-request');
  };
  return { openPullRequest, reviewPullRequest, openPullRequestSurface };
}

type UsePullRequestsInput = {
  store: WorkspaceStore;
  pullRequestTarget: PullRequestTarget | null;
  selected: Session | undefined;
  drafts: Record<string, string>;
  changeDraft: (id: string, value: string) => void;
  selectedKey: string;
  browsing: boolean;
  creating: boolean;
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
  draftLimitCharacters: number;
};

export function usePullRequests({
  store,
  pullRequestTarget,
  selected,
  drafts,
  changeDraft,
  selectedKey,
  browsing,
  creating,
  selectNow,
  setPanel,
  draftLimitCharacters,
}: UsePullRequestsInput) {
  const pullRequestsAvailable = store.computers.some(computer =>
    computer.capabilities.includes('pull-requests'),
  );
  const pullRequestBlockedReason = (hostId: string) =>
    pullRequestsUnavailableReason(
      store.computers.find(computer => computer.id === hostId),
    ) || (store.hostReady(hostId) ? '' : 'Session history is still loading.');
  const pullRequestApi = (hostId: string) =>
    window.nesvo ? desktopApi(hostId) : null;
  const linkedSessions = pullRequestTarget
    ? store.sessions.filter(
        session =>
          session.hostId === pullRequestTarget.hostId &&
          sameReference(session.pullRequest, pullRequestTarget.reference),
      )
    : [];
  const checkoutSession =
    selected && linkedSessions.includes(selected) ? selected : null;
  const agentReviewBlockedReason = (hostId: string) =>
    store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('pull-request-reviews')
      ? ''
      : 'Update this computer’s Nesvo host and reconnect to review pull requests with an agent.';
  const reviewDirectory =
    linkedSessions.find(session => session.worktree)?.worktree
      ?.projectDirectory ??
    (selected && selected.hostId === pullRequestTarget?.hostId
      ? (selected.worktree?.projectDirectory ?? selected.directory)
      : '');
  const threadTarget = checkoutSession ?? linkedSessions[0] ?? selected ?? null;
  const sendToSession = (text: string) => {
    if (!threadTarget) return;
    const key = entityKey(threadTarget);
    const existing = drafts[key]?.trim();
    changeDraft(
      key,
      (existing
        ? `${existing}

${text}`
        : text
      ).slice(0, draftLimitCharacters),
    );
    if (key !== selectedKey || browsing || creating) {
      selectNow(key);
      setPanel('pull-request');
    }
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById('message-input')?.focus(),
      ),
    );
  };
  return {
    pullRequestsAvailable,
    pullRequestBlockedReason,
    pullRequestApi,
    linkedSessions,
    checkoutSession,
    agentReviewBlockedReason,
    reviewDirectory,
    threadTarget,
    sendToSession,
  };
}

type GetSessionPullRequestInput = {
  sessionPanels: boolean;
  selected: Session | undefined;
  panel:
    | 'diff'
    | 'files'
    | 'skills'
    | 'pull-request'
    | 'changes'
    | 'terminal'
    | 'details'
    | 'context'
    | 'child-work'
    | null;
  pullRequestLayout: PullRequestPanelLayout;
  pullRequestsView: boolean;
  pullRequestTarget: PullRequestTarget | null;
  reviewPullRequest: (target: PullRequestTarget) => void;
};

export function getSessionPullRequest({
  sessionPanels,
  selected,
  panel,
  pullRequestLayout,
  pullRequestsView,
  pullRequestTarget,
  reviewPullRequest,
}: GetSessionPullRequestInput) {
  const sessionPullRequest =
    sessionPanels && selected?.pullRequest
      ? { hostId: selected.hostId, reference: selected.pullRequest }
      : null;
  const reviewingSessionPullRequest =
    !!sessionPullRequest &&
    panel === 'pull-request' &&
    pullRequestLayout === 'session' &&
    !pullRequestsView &&
    pullRequestTarget?.hostId === sessionPullRequest.hostId &&
    sameReference(pullRequestTarget.reference, sessionPullRequest.reference);
  const reviewSessionPullRequest = sessionPullRequest
    ? () => reviewPullRequest(sessionPullRequest)
    : undefined;
  return { reviewingSessionPullRequest, reviewSessionPullRequest };
}
