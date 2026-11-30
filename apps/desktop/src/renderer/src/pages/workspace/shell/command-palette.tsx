import {
  type DesktopSession as Session,
  isGroupableSession,
  type Computer,
} from '@nesvo/contracts';
import {
  Archive,
  ArchiveRestore,
  FolderCheck,
  FolderInput,
  FolderOpen,
  Gauge,
  Pencil,
  Pin,
  PinOff,
  Plug,
} from 'lucide-react';
import { errorDetail, type SessionFilterKeys } from '@/entities/session';
import type { PaletteCommand } from '@/features/command-palette';
import { shortcutKeys } from '@/shared/lib/keyboard-shortcuts';
import { entityKey } from '@/shared/lib/host-key';
import type { RowAction } from '@/widgets/session-sidebar/row-actions-menu';
import type { useHousekeeping } from '../use-housekeeping';
import type { SettingsPage } from '@/widgets/settings';
import { workspaceCommands } from '../workspace-commands';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import type { ConversationAction } from '@/features/conversation-context/conversation-actions';
import type { ResumeCandidate } from '@/features/resume-session/resume-candidates';

type CreateSessionCommandsInput = {
  selectedKey: string;
  browsing: boolean;
  creating: boolean;
  guardEditor: (proceed: () => void) => void;
  selectNow: (id: string, targetId?: string) => void;
  diffTrigger: RefObject<HTMLElement | null>;
  panelTrigger: () => HTMLElement | null;
  store: WorkspaceStore;
  setDiffTarget: Dispatch<
    SetStateAction<{
      reviewId: string;
      path?: string;
    } | null>
  >;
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
  housekeeping: ReturnType<typeof useHousekeeping>;
  deleteAction: (session: Session) => RowAction | null;
  setRenameTarget: Dispatch<SetStateAction<Session | null>>;
  setMoveTarget: Dispatch<SetStateAction<Session | null>>;
  threadActions: (session: Session) => RowAction[];
  exportAction: (session: Session) => RowAction;
  setFinishingWorktree: Dispatch<SetStateAction<boolean>>;
  openCard: (trigger: HTMLElement | null) => void;
  supportsMcp: (hostId: string) => boolean;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
};

export function createSessionCommands({
  selectedKey,
  browsing,
  creating,
  guardEditor,
  selectNow,
  diffTrigger,
  panelTrigger,
  store,
  setDiffTarget,
  setPanel,
  housekeeping,
  deleteAction,
  setRenameTarget,
  setMoveTarget,
  threadActions,
  exportAction,
  setFinishingWorktree,
  openCard,
  supportsMcp,
  setErrors,
}: CreateSessionCommandsInput) {
  const showSession = (session: Session, then: () => void) => {
    const key = entityKey(session);
    if (key === selectedKey && !browsing && !creating) {
      then();
      return;
    }
    guardEditor(() => {
      selectNow(key);
      then();
    });
  };
  const openSessionFiles = (session: Session) =>
    showSession(session, () => {
      diffTrigger.current = panelTrigger();
      const latest = store.reviews
        .filter(
          review =>
            review.sessionId === session.id && review.hostId === session.hostId,
        )
        .sort((a, b) => b.version - a.version)[0];
      setDiffTarget(latest ? { reviewId: latest.id } : null);
      setPanel('files');
    });
  const openSessionMcp = (session: Session) =>
    showSession(session, () =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>('[data-session-mcp]')?.click(),
        ),
      ),
    );
  const rowCommand = (id: string, action: RowAction): PaletteCommand[] =>
    action === 'separator'
      ? []
      : [
          {
            id,
            label: action.label,
            icon: action.icon,
            disabled: action.disabled,
            run: action.onSelect,
          },
        ];
  const sessionCommands = (session: Session): PaletteCommand[] => {
    const groupable = isGroupableSession(session);
    const archived = !!session.archivedAt;
    const ready = store.hostReady(session.hostId);
    const busy = session.status === 'running' || session.status === 'stopping';
    const housekept = groupable && housekeeping.supports(session.hostId);
    const removal = deleteAction(session);
    const commands: PaletteCommand[] = [
      {
        id: 'rename',
        label: 'Rename…',
        icon: <Pencil />,
        keywords: 'title name',
        disabled: !ready || !housekeeping.supports(session.hostId),
        run: () => setRenameTarget(session),
      },
    ];
    if (housekept && !archived)
      commands.push(
        {
          id: 'pin',
          label: session.pinned ? 'Unpin' : 'Pin',
          icon: session.pinned ? <PinOff /> : <Pin />,
          keywords: 'favorite top',
          disabled: !ready,
          run: () => void housekeeping.setPinned(session, !session.pinned),
        },
        {
          id: 'move',
          label: 'Move to group…',
          icon: <FolderInput />,
          keywords: 'group folder organize',
          disabled: !ready,
          run: () => setMoveTarget(session),
        },
      );
    threadActions(session).forEach((action, index) =>
      commands.push(...rowCommand(`thread-${index}`, action)),
    );
    commands.push(...rowCommand('export', exportAction(session)));
    if (session.worktree && window.nesvo)
      commands.push({
        id: 'finish-worktree',
        label: 'Finish worktree…',
        icon: <FolderCheck />,
        keywords: 'branch checkout keep remove',
        run: () => showSession(session, () => setFinishingWorktree(true)),
      });
    commands.push({
      id: 'files',
      label: 'Open files',
      icon: <FolderOpen />,
      shortcut: shortcutKeys('files'),
      keywords: 'explorer tree panel',
      run: () => openSessionFiles(session),
    });
    commands.push({
      id: 'details',
      label: 'Session details',
      icon: <Gauge />,
      keywords:
        'computer folder branch worktree workflow limits usage context window',
      run: () =>
        showSession(session, () =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => openCard(null)),
          ),
        ),
    });
    if (supportsMcp(session.hostId))
      commands.push({
        id: 'mcp',
        label: 'MCP servers…',
        icon: <Plug />,
        keywords: 'tools hooks servers',
        disabled: !ready,
        run: () => openSessionMcp(session),
      });
    if (housekept)
      commands.push({
        id: 'archive',
        label: archived ? 'Unarchive' : 'Archive',
        icon: archived ? <ArchiveRestore /> : <Archive />,
        keywords: 'hide restore',
        disabled: !ready || (!archived && busy),
        run: () => void housekeeping.setArchived(session, !archived),
      });
    if (removal) commands.push(...rowCommand('delete', removal));
    return commands.map(command => ({
      ...command,
      id: `session-${command.id}`,
    }));
  };
  const paletteSessionActions = (key: string) => {
    const session = store.sessions.find(item => entityKey(item) === key);
    if (!session) return [];
    const commands = sessionCommands(session);
    const host = store.computers.find(
      computer => computer.id === session.hostId,
    );
    if (
      !session.parentId &&
      !session.workflowRunId &&
      !session.workflowStepId &&
      !session.scheduledJobId &&
      !session.archivedAt &&
      !store.sessions.some(
        child =>
          child.hostId === session.hostId && child.parentId === session.id,
      ) &&
      host?.capabilities.includes('coordinator-orchestration') &&
      store.hostReady(session.hostId)
    ) {
      commands.push({
        id: 'enable-coordinator-wake',
        label: 'Resume when children finish',
        icon: <FolderOpen />,
        run: () => {
          void (async () => {
            const target = { sessionId: session.id };
            const state = await window.nesvo.readCoordinatorWake(
              target,
              session.hostId,
            );
            if (!state.enabled)
              await window.nesvo.setCoordinatorWake(
                {
                  ...target,
                  enabled: true,
                  actionId: crypto.randomUUID(),
                  expectedRevision: state.revision,
                },
                session.hostId,
              );
          })().catch(error =>
            setErrors(previous => ({
              ...previous,
              [entityKey(session)]: errorDetail(error),
            })),
          );
        },
      });
    }
    return commands;
  };
  return { sessionCommands, paletteSessionActions };
}

type CreatePaletteCommandsInput = {
  selected: Session | undefined;
  store: WorkspaceStore;
  selectedHostId: string;
  openCreate: () => void;
  openInbox: () => void;
  openWorkflows: () => void;
  openFlows: () => void;
  automationComputers: Computer[];
  openAutomations: (target?: string) => void;
  pullRequestsAvailable: boolean;
  openPullRequests: () => void;
  openCosts: () => void;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  guardEditor: (proceed: () => void) => void;
  onOpenOnboarding: () => void;
  isWide: () => boolean;
  toggleSidebar: (open: boolean) => void;
  sidebarOpen: boolean;
  sessionPanels: boolean;
  openFiles: () => void;
  openDiff: (reviewId: string, path?: string) => void;
  openSkills: () => void;
  reviewSessionPullRequest: (() => void) | undefined;
  openHistorySearch: (query?: string) => void;
  cleanupAvailable: boolean;
  openCleanup: () => void;
  bulkResumeCandidates: ResumeCandidate[];
  setBulkResumeOpen: Dispatch<SetStateAction<boolean>>;
  browsing: boolean;
  creating: boolean;
  canOpenInTerminal: (session: Session) => boolean;
  openInTerminal: (session: Session) => Promise<void>;
  nextNeedsMe: () => void;
  filterKeys: SessionFilterKeys;
  lastSession: () => void;
  sessionConversationActions: (session: Session) => ConversationAction[];
  sessionCommands: (session: Session) => PaletteCommand[];
};

export function createPaletteCommands({
  selected,
  store,
  selectedHostId,
  openCreate,
  openInbox,
  openWorkflows,
  openFlows,
  automationComputers,
  openAutomations,
  pullRequestsAvailable,
  openPullRequests,
  openCosts,
  setSettingsPage,
  guardEditor,
  onOpenOnboarding,
  isWide,
  toggleSidebar,
  sidebarOpen,
  sessionPanels,
  openFiles,
  openDiff,
  openSkills,
  reviewSessionPullRequest,
  openHistorySearch,
  cleanupAvailable,
  openCleanup,
  bulkResumeCandidates,
  setBulkResumeOpen,
  browsing,
  creating,
  canOpenInTerminal,
  openInTerminal,
  nextNeedsMe,
  filterKeys,
  lastSession,
  sessionConversationActions,
  sessionCommands,
}: CreatePaletteCommandsInput) {
  const paletteCommands = () => {
    const latestReview = selected
      ? store.reviews
          .filter(
            review =>
              review.sessionId === selected.id &&
              review.hostId === selectedHostId,
          )
          .sort((a, b) => b.version - a.version)[0]
      : undefined;
    return workspaceCommands({
      newSession: openCreate,
      inbox: openInbox,
      workflows: openWorkflows,
      flows: openFlows,
      automations:
        automationComputers.length > 0 ? () => openAutomations() : undefined,
      pullRequests: pullRequestsAvailable ? openPullRequests : undefined,
      costs: window.nesvo ? openCosts : undefined,
      settings: () => setSettingsPage('general'),
      detectSetup: () => setSettingsPage('your-setup'),
      shortcuts: () => setSettingsPage('shortcuts'),
      gettingStarted: () => guardEditor(onOpenOnboarding),
      toggleSidebar: isWide() ? () => toggleSidebar(!sidebarOpen) : undefined,
      files: sessionPanels ? openFiles : undefined,
      diff:
        sessionPanels && latestReview
          ? () => openDiff(latestReview.id)
          : undefined,
      skills: sessionPanels ? openSkills : undefined,
      reviewPullRequest: reviewSessionPullRequest,
      searchHistory: () => openHistorySearch(),
      cleanUp: cleanupAvailable ? openCleanup : undefined,
      resumeSessions: bulkResumeCandidates.length
        ? () => setBulkResumeOpen(true)
        : undefined,
      openInTerminal:
        !browsing && !creating && selected && canOpenInTerminal(selected)
          ? () => void openInTerminal(selected)
          : undefined,
      nextNeedsMe,
      needsMeCount: filterKeys['needs-me'].size,
      lastSession,
      conversation:
        !sessionPanels && !browsing && !creating && selected
          ? sessionConversationActions(selected).map(action => ({
              id: action.id,
              label: action.label,
              icon: action.icon,
              keywords: `${action.keywords} current session`,
              disabled: action.disabled,
              run: action.run,
            }))
          : [],
    }).concat(
      sessionPanels && selected
        ? sessionCommands(selected)
            .filter(command => command.id !== 'session-files')
            .map(command => ({
              ...command,
              group: 'Current session',
              keywords: [command.keywords, 'session current'].join(' '),
            }))
        : [],
    );
  };
  return { paletteCommands };
}
