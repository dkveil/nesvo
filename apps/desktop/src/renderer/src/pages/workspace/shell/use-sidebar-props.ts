import type { DesktopSession as Session, Computer } from '@nesvo/contracts';
import type { ThreadSetup } from '@/features/new-thread';
import { hostKey } from '@/shared/lib/host-key';
import type { useRunningApps } from '@/features/running-apps/use-running-apps';
import type { useInboxGateRules } from '@/widgets/review-inbox/use-inbox-gate-rules';
import type { useInboxItems } from '@/features/inbox-rules';
import type { RowAction } from '@/widgets/session-sidebar/row-actions-menu';
import type { useHousekeeping } from '../use-housekeeping';
import type { SettingsPage } from '@/widgets/settings';
import type { Dispatch, SetStateAction } from 'react';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';
import type { SessionFilterKeys, SessionFilter } from '@/entities/session';
import type { ResumeCandidate } from '@/features/resume-session/resume-candidates';
import { countPendingActions } from '../model/use-pending-actions';

type GetSidebarPropsInput = {
  runningApps: ReturnType<typeof useRunningApps>;
  profilesFor: (hostId: string) => {
    provider: 'Claude Code' | 'Codex';
    label: string;
    configDirectory: string;
    id: string;
  }[];
  accountLabel: (session: Session) => string | undefined;
  threadActions: (session: Session) => RowAction[];
  deleteAction: (session: Session) => RowAction | null;
  housekeeping: ReturnType<typeof useHousekeeping>;
  cleanupAvailable: boolean;
  openCleanup: () => void;
  bulkResumeCandidates: ResumeCandidate[];
  setNavigationOpen: Dispatch<SetStateAction<boolean>>;
  setBulkResumeOpen: Dispatch<SetStateAction<boolean>>;
  store: WorkspaceStore;
  creating: boolean;
  threadSetup: ThreadSetup;
  selectedHostId: string;
  selectedComputer: Computer | undefined;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  inboxGateRules: ReturnType<typeof useInboxGateRules>;
  inboxRules: ReturnType<typeof useInboxItems>;
  automations: WorkspaceAutomations;
  routeOf: (session: Session) => 'inbox' | 'parent' | 'both';
  costsView: boolean;
  workflowsView: boolean;
  pullRequestsView: boolean;
  automation: string;
  selectedKey: string;
  unreadKeys: Set<string>;
  inbox: boolean;
  select: (id: string, targetId?: string) => void;
  openHistorySearch: (query?: string) => void;
  openInbox: () => void;
  openWorkflows: () => void;
  openCreate: () => void;
  automationComputers: Computer[];
  openAutomations: (target?: string) => void;
  pullRequestsAvailable: boolean;
  openPullRequests: () => void;
  sessionFilter: SessionFilter;
  filterKeys: SessionFilterKeys;
  setSessionFilter: Dispatch<
    SetStateAction<'running' | 'failed' | 'all' | 'needs-me'>
  >;
};

export function getSidebarProps({
  runningApps,
  profilesFor,
  accountLabel,
  threadActions,
  deleteAction,
  housekeeping,
  cleanupAvailable,
  openCleanup,
  bulkResumeCandidates,
  setNavigationOpen,
  setBulkResumeOpen,
  store,
  creating,
  threadSetup,
  selectedHostId,
  selectedComputer,
  setSettingsPage,
  inboxGateRules,
  inboxRules,
  automations,
  routeOf,
  costsView,
  workflowsView,
  pullRequestsView,
  automation,
  selectedKey,
  unreadKeys,
  inbox,
  select,
  openHistorySearch,
  openInbox,
  openWorkflows,
  openCreate,
  automationComputers,
  openAutomations,
  pullRequestsAvailable,
  openPullRequests,
  sessionFilter,
  filterKeys,
  setSessionFilter,
}: GetSidebarPropsInput) {
  const sidebarProps = {
    runningApps,
    profilesFor,
    accountLabel,
    threadActions,
    deleteAction,
    housekeeping,
    onCleanUp: cleanupAvailable ? openCleanup : undefined,
    resumableCount: bulkResumeCandidates.filter(
      candidate => !candidate.restartOnly,
    ).length,
    onResumeSessions: () => {
      setNavigationOpen(false);
      setBulkResumeOpen(true);
    },
    loading: store.loading,
    currentHostId: creating ? threadSetup.hostId : selectedHostId,
    sessions: store.sessions,
    workflowRuns: store.workflowRuns,
    computers: store.computers,
    hostName: selectedComputer?.name ?? 'Local',
    onComputers: () => {
      setNavigationOpen(false);
      setSettingsPage('computers');
    },
    onSettings: () => {
      setNavigationOpen(false);
      setSettingsPage('general');
    },
    pendingActions: countPendingActions({
      store,
      inboxGateRules,
      inboxRules,
      automations,
      routeOf,
    }),
    selectedId:
      creating || costsView || workflowsView || pullRequestsView || automation
        ? ''
        : selectedKey,
    unreadKeys,
    reviewKeys: new Set(
      store.reviews.flatMap(review =>
        review.status === 'pending'
          ? [hostKey(review.sessionId, review.hostId)]
          : [],
      ),
    ),
    inbox,
    workflows: workflowsView,
    onSelect: select,
    onSearchHistory: openHistorySearch,
    onInbox: openInbox,
    onWorkflows: openWorkflows,
    onCreate: openCreate,
    scheduledJobs: automations.jobs,
    automations: !!automation,
    automationsAvailable: automationComputers.length > 0,
    onAutomations: () => openAutomations(),
    pullRequests: pullRequestsView,
    onPullRequests: pullRequestsAvailable ? openPullRequests : undefined,
    filter: sessionFilter,
    filterKeys,
    onFilterChange: setSessionFilter,
  };
  return { sidebarProps };
}
