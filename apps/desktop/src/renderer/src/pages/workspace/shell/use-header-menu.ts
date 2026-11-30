import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { DesktopSession as Session } from '@nesvo/contracts';
import type { ThreadSetup } from '@/features/new-thread';
import type { PaletteMode } from '@/features/command-palette';
import { useGitBranch } from '@/features/git-branch/use-git-branch';
import type { SettingsPage } from '@/widgets/settings';
import { desktopApi } from '../use-sessions';
import { readSidebarOpen } from '../sidebar-preference';
import { useWorkspaceShortcuts } from '../use-workspace-shortcuts';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import type { ProviderState } from '@/entities/session';

type UseHeaderSizingInput = {
  cardSession: Session | null;
  visiblePanel:
    | true
    | 'context'
    | 'files'
    | 'diff'
    | 'skills'
    | 'changes'
    | 'details'
    | 'pull-request'
    | 'terminal'
    | 'child-work'
    | null;
  viewportWidth: number;
};

export function useHeaderSizing({
  cardSession,
  visiblePanel,
  viewportWidth,
}: UseHeaderSizingInput) {
  const headerRef = useRef<HTMLElement>(null);
  const [narrowHeader, setNarrowHeader] = useState(false);
  const panelBesideSession =
    !!cardSession &&
    !!visiblePanel &&
    (visiblePanel === 'pull-request' || viewportWidth >= 1200);
  const compactSessionHeader = panelBesideSession && narrowHeader;
  const headerIconSize: 24 | 32 = compactSessionHeader ? 24 : 32;
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const observer = new ResizeObserver(() =>
      setNarrowHeader(header.clientWidth < 640),
    );
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  return {
    headerRef,
    panelBesideSession,
    compactSessionHeader,
    headerIconSize,
  };
}

type UseHeaderShortcutsInput = {
  openPalette: (mode: PaletteMode) => void;
  openHistorySearch: (query?: string) => void;
  isWide: () => boolean;
  toggleSidebar: (open: boolean) => void;
  openCreate: () => void;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  sessionPanels: boolean;
  openFiles: () => void;
  reviewingSessionPullRequest: boolean;
  closeDiff: () => void;
  reviewSessionPullRequest: (() => void) | undefined;
  stepSession: (direction: 1 | -1) => void;
  nextNeedsMe: () => void;
  lastSession: () => void;
  jumpToSection: (index: number) => void;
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
  visiblePanel:
    | true
    | 'context'
    | 'files'
    | 'diff'
    | 'skills'
    | 'changes'
    | 'details'
    | 'pull-request'
    | 'terminal'
    | 'child-work'
    | null;
  closeCard: () => void;
  selected: Session | undefined;
  stop: (target?: Session | undefined) => Promise<string>;
};

export function useHeaderShortcuts({
  openPalette,
  openHistorySearch,
  isWide,
  toggleSidebar,
  openCreate,
  setSettingsPage,
  sessionPanels,
  openFiles,
  reviewingSessionPullRequest,
  closeDiff,
  reviewSessionPullRequest,
  stepSession,
  nextNeedsMe,
  lastSession,
  jumpToSection,
  panel,
  visiblePanel,
  closeCard,
  selected,
  stop,
}: UseHeaderShortcutsInput) {
  useWorkspaceShortcuts({
    openPalette,
    openHistorySearch: () => openHistorySearch(),
    toggleSidebar: () => {
      if (isWide()) toggleSidebar(!readSidebarOpen());
    },
    newSession: openCreate,
    openSettings: () => setSettingsPage('general'),
    openFiles: () => {
      if (sessionPanels) openFiles();
    },
    reviewPullRequest: () => {
      if (reviewingSessionPullRequest) closeDiff();
      else reviewSessionPullRequest?.();
    },
    stepSession,
    nextNeedsMe,
    lastSession,
    jumpToSection,
    interruptComposer: () => {
      if (panel && visiblePanel) {
        if (panel === 'details') closeCard();
        else closeDiff();
        return true;
      }
      if (selected?.status !== 'running' || !selected.runId) return false;
      void stop(selected);
      return true;
    },
    focusComposer: () => {
      const composer = document.getElementById('message-input');
      if (!composer) return false;
      composer.focus();
      return true;
    },
  });
}

type UseWorkspaceHeadingInput = {
  creating: boolean;
  browsing: boolean;
  selected: Session | undefined;
  store: WorkspaceStore;
  threadSetup: ThreadSetup;
  selectedHostId: string;
};

export function useWorkspaceHeading({
  creating,
  browsing,
  selected,
  store,
  threadSetup,
  selectedHostId,
}: UseWorkspaceHeadingInput) {
  const showingNewThread =
    creating || (!browsing && !selected && !store.loading && !store.error);
  const breadcrumbDirectory = showingNewThread
    ? threadSetup.directory.trim()
    : !browsing && selected
      ? (selected.worktree?.projectDirectory ?? selected.directory)
      : null;
  const breadcrumbHostId = showingNewThread
    ? threadSetup.hostId
    : selectedHostId;
  return { showingNewThread, breadcrumbDirectory, breadcrumbHostId };
}

type UseWorkspaceHeaderInput = {
  store: WorkspaceStore;
  breadcrumbHostId: string;
  showingNewThread: boolean;
  browsing: boolean;
  selected: Session | undefined;
  breadcrumbDirectory: string | null;
  parentSession: Session | undefined;
  creating: boolean;
  selectedProviderState: ProviderState | undefined;
};

export function useWorkspaceHeader({
  store,
  breadcrumbHostId,
  showingNewThread,
  browsing,
  selected,
  breadcrumbDirectory,
  parentSession,
  creating,
  selectedProviderState,
}: UseWorkspaceHeaderInput) {
  const readBranch = window.nesvo
    ? (hostId: string, directory: string) =>
        desktopApi(hostId).readGitBranch({ directory })
    : undefined;
  const branchReadable =
    !!window.nesvo &&
    store.hostReady(breadcrumbHostId) &&
    !!store.computers
      .find(computer => computer.id === breadcrumbHostId)
      ?.capabilities.includes('git-branch');
  const headerWorktree =
    !showingNewThread && !browsing ? selected?.worktree : undefined;
  const branch = useGitBranch({
    hostId: breadcrumbHostId,
    directory: breadcrumbDirectory ?? '',
    enabled: branchReadable && !headerWorktree,
    api: window.nesvo ? desktopApi(breadcrumbHostId) : undefined,
  });
  const sessionWorktree = selected?.worktree ?? parentSession?.worktree;
  const finishedWorktree =
    !!sessionWorktree && sessionWorktree.state !== 'active';
  const providerIssue =
    !browsing &&
    !creating &&
    selectedProviderState &&
    (selectedProviderState.error ||
      selectedProviderState.status?.status !== 'ready')
      ? selectedProviderState
      : null;
  return {
    readBranch,
    headerWorktree,
    branch,
    finishedWorktree,
    providerIssue,
  };
}
