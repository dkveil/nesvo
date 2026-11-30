import { lazy, Suspense, type Dispatch, type SetStateAction } from 'react';
import type { DesktopSession as Session } from '@nesvo/contracts';
import { GitPullRequest } from 'lucide-react';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { StatusMessage } from '@/shared/ui/status-message';
import type { SettingsPage } from '@/widgets/settings';
import { desktopApi } from '../use-sessions';
import type { AgentCommentTarget } from '@/features/code-comments/agent-target';
import { referenceKey, type PullRequestTarget } from '@/entities/pull-request';
import type { PullRequestPanelLayout } from '@/widgets/pull-request';
import { PanelPlaceholder } from '../panel-placeholder';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type PullRequestSidePanelProps = {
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
  pullRequestTarget: PullRequestTarget | null;
  creating: boolean;
  pullRequestsView: boolean;
  browsing: boolean;
  selected: Session | undefined;
  pullRequestApi: (hostId: string) => ReturnType<typeof desktopApi> | null;
  closeDiff: () => void;
  pullRequestLayout: PullRequestPanelLayout;
  openPullRequestSurface: (target: PullRequestTarget) => void;
  pullRequestBlockedReason: (hostId: string) => string;
  agentReviewBlockedReason: (
    hostId: string,
  ) =>
    | ''
    | 'Update this computer’s Nesvo host and reconnect to review pull requests with an agent.';
  reviewDirectory: string;
  select: (id: string, targetId?: string) => void;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  checkoutSession: Session | null;
  threadTarget: Session | null;
  sendToSession: (text: string) => void;
  agentCommentsFor: (
    target: Session | null,
    preferred: boolean,
    onAdded: (target: Session) => void,
  ) => AgentCommentTarget;
  linkedSessions: Session[];
  selectedKey: string;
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
  store: WorkspaceStore;
};

export function PullRequestSidePanel({
  panel,
  pullRequestTarget,
  creating,
  pullRequestsView,
  browsing,
  selected,
  pullRequestApi,
  closeDiff,
  pullRequestLayout,
  openPullRequestSurface,
  pullRequestBlockedReason,
  agentReviewBlockedReason,
  reviewDirectory,
  select,
  setSettingsPage,
  checkoutSession,
  threadTarget,
  sendToSession,
  agentCommentsFor,
  linkedSessions,
  selectedKey,
  selectNow,
  setPanel,
  store,
}: PullRequestSidePanelProps) {
  return (
    <>
      {' '}
      {panel === 'pull-request' &&
        pullRequestTarget &&
        !creating &&
        (pullRequestsView || (!browsing && selected)) &&
        pullRequestApi(pullRequestTarget.hostId) && (
          <Suspense
            fallback={
              <PanelPlaceholder
                onClose={closeDiff}
                kind={
                  !pullRequestsView && pullRequestLayout === 'session'
                    ? 'pull-request-review'
                    : 'pull-request'
                }
                icon={GitPullRequest}
                title="Pull request"
              >
                <StatusMessage tone="loading" layout="padded">
                  Loading pull request…
                </StatusMessage>
              </PanelPlaceholder>
            }
          >
            <PullRequestPanel
              key={`${referenceKey(pullRequestTarget)}:${pullRequestsView ? 'surface' : pullRequestLayout}`}
              layout={pullRequestsView ? 'surface' : pullRequestLayout}
              onExpand={() => openPullRequestSurface(pullRequestTarget)}
              target={pullRequestTarget}
              api={desktopApi(pullRequestTarget.hostId)}
              blockedReason={pullRequestBlockedReason(pullRequestTarget.hostId)}
              reviewBlockedReason={agentReviewBlockedReason(
                pullRequestTarget.hostId,
              )}
              reviewDirectory={reviewDirectory}
              onOpenSession={sessionId =>
                select(hostKey(sessionId, pullRequestTarget.hostId))
              }
              onOpenCodeReviewSettings={() => setSettingsPage('code-review')}
              linkedSession={checkoutSession}
              sendTargetTitle={threadTarget?.title ?? ''}
              onSendToSession={sendToSession}
              agentComments={agentCommentsFor(
                threadTarget,
                !!(checkoutSession ?? linkedSessions[0]),
                target => {
                  const key = entityKey(target);
                  if (key !== selectedKey || browsing || creating) {
                    selectNow(key);
                    setPanel('pull-request');
                  }
                },
              )}
              onLinked={session => store.merge([session])}
              onClose={closeDiff}
            />
          </Suspense>
        )}
    </>
  );
}

const PullRequestPanel = lazy(() => import('@/widgets/pull-request'));
