import type { DesktopSession as Session } from '@nesvo/contracts';
import { entityKey } from '@/shared/lib/host-key';
import type { SettingsPage } from '@/widgets/settings';
import type { desktopApi } from '../use-sessions';
import type { PullRequestTarget } from '@/entities/pull-request';
import { PullRequestsView } from '@/widgets/pull-requests';
import type { PullRequestPanelLayout } from '@/widgets/pull-request';
import type { Dispatch, SetStateAction } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type PullRequestsPaneProps = {
  pullRequestHandoff: Session | null;
  store: WorkspaceStore;
  selected: Session | undefined;
  pullRequestApi: (hostId: string) => ReturnType<typeof desktopApi> | null;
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
  openPullRequest: (
    target: PullRequestTarget,
    layout?: PullRequestPanelLayout,
  ) => void;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
};

export function PullRequestsPane({
  pullRequestHandoff,
  store,
  selected,
  pullRequestApi,
  panel,
  pullRequestTarget,
  openPullRequest,
  setSettingsPage,
}: PullRequestsPaneProps) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <PullRequestsView
        key={
          pullRequestHandoff ? entityKey(pullRequestHandoff) : 'pull-requests'
        }
        computers={store.computers}
        hostId={pullRequestHandoff?.hostId ?? selected?.hostId ?? 'local'}
        directory={
          pullRequestHandoff?.worktree?.projectDirectory ??
          selected?.directory ??
          ''
        }
        initialQuery={
          pullRequestHandoff?.worktree
            ? `head:${pullRequestHandoff.worktree.branch}`
            : undefined
        }
        apiFor={pullRequestApi}
        openTarget={panel === 'pull-request' ? pullRequestTarget : null}
        onOpen={openPullRequest}
        onOpenCodeReviewSettings={() => setSettingsPage('code-review')}
      />
    </div>
  );
}
