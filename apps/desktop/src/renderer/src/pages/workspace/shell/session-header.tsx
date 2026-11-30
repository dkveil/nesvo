import type { FeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { Badge } from '@/shared/ui/badge';
import type {
  DecideReviewInput,
  DesktopReview as Review,
  DesktopSession as Session,
  Computer,
  RunningApp,
  SessionWorktree,
} from '@nesvo/contracts';
import {
  ArrowLeft,
  BookOpen,
  FolderOpen,
  Gauge,
  GitCompareArrows,
  PanelRight,
  Plus,
  SquareDashed,
  SquareTerminal,
  MoreHorizontal,
} from 'lucide-react';
import {
  directoryLabel,
  sessionRoleLabel,
  sessionStatusLabel,
} from '@/entities/session';
import { showsRunStatus } from '@/entities/workflow';
import type { EditorTarget } from '@/widgets/workflow-definitions';
import { shortcutKeys } from '@/shared/lib/keyboard-shortcuts';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { Button } from '@/shared/ui/button';
import { BranchChip } from '@/features/git-branch/branch-chip';
import { RunningAppsChip } from '@/features/running-apps/running-apps-chip';
import { openRunningApp } from '@/features/running-apps/use-running-apps';
import type { useGitBranch } from '@/features/git-branch/use-git-branch';
import { FinishWorktreeDialog } from '@/features/session-worktree/finish-worktree';
import { IconButton } from '@/shared/ui/icon-button';
import { ProjectChip } from '@/shared/ui/project-chip';
import type { useCoordinatorWake } from '@/widgets/delegations/use-coordinator-wake';
import { CoordinatorWait } from '@/widgets/delegations/coordinator-wait';
import { WorkflowStatus } from '@/widgets/workflow-status';
import { SessionReviews } from '@/widgets/session-reviews';
import type { SessionSidebar } from '@/widgets/session-sidebar';
import { OverflowMenu, type MenuAction } from '@/shared/ui/overflow-menu';
import { BrandWordmark } from '@/shared/ui/brand-wordmark';
import { ProviderUsage } from '@/widgets/provider-rail';
import { Hint } from '@/shared/ui/tooltip';
import type { ScheduledJob } from '@/entities/scheduled-job';
import { cn } from '@/shared/lib/cn';
import { desktopApi } from '../model/use-sessions';
import { SessionPullRequest } from '@/features/session-pull-request';
import type { PullRequestTarget } from '@/entities/pull-request';
import type {
  Dispatch,
  SetStateAction,
  RefObject,
  ReactElement,
  ComponentProps,
} from 'react';
import type {
  WorkspaceStore,
  WorkspacePanel,
  WorkflowRunSnapshot,
  WorkspaceUsageProps,
} from '@/pages/workspace/model/types';
import { MobileNavigation } from './mobile-navigation';

type SessionHeaderProps = {
  isFeatureVisible: FeatureVisibility;
  headerRef: RefObject<HTMLElement | null>;
  macWindowed: boolean;
  sidebarOpen: boolean;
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
  sidebarToggleButton: ReactElement;
  selectedHostId: string;
  usageProps: WorkspaceUsageProps;
  navigationOpen: boolean;
  setNavigationOpen: Dispatch<SetStateAction<boolean>>;
  navigationToggle: RefObject<HTMLButtonElement | null>;
  sidebarProps: ComponentProps<typeof SessionSidebar> & {
    automations: boolean;
    automationsAvailable: boolean;
  };
  parentSession: Session | undefined;
  browsing: boolean;
  creating: boolean;
  select: (id: string, targetId?: string) => void;
  panelBesideSession: boolean;
  branch: ReturnType<typeof useGitBranch>;
  headerWorktree: undefined | SessionWorktree;
  breadcrumbDirectory: string | null;
  sessionPanels: boolean;
  selected: Session | undefined;
  selectedApps: readonly RunningApp[];
  portOwner: (id: string) => string;
  automationView: string | null;
  openAutomations: (target?: string) => void;
  workflowPage: 'workflows' | 'flows' | null;
  setWorkflowPage: Dispatch<SetStateAction<'workflows' | 'flows' | null>>;
  costsView: boolean;
  creationGroupName: string | undefined;
  workflowsView: boolean;
  workflowsEditor: EditorTarget | null;
  pullRequestsView: boolean;
  inbox: boolean;
  automationJob: ScheduledJob | undefined;
  forkSource:
    | { sessionId: string; title: string; messageId: string | null }
    | null
    | undefined;
  selectNow: (id: string, targetId?: string) => void;
  setMessageTarget: Dispatch<SetStateAction<{ id: string } | null>>;
  selectedKey: string;
  pullRequestBlockedReason: (hostId: string) => string;
  reviewingSessionPullRequest: boolean;
  headerIconSize: 24 | 32;
  closeDiff: () => void;
  reviewPullRequest: (target: PullRequestTarget) => void;
  store: WorkspaceStore;
  offersFinishAfterMerge: (session: Session) => boolean;
  setMergeTarget: Dispatch<SetStateAction<Session | null>>;
  selectedAccount: string | undefined;
  selectedComputer: Computer | undefined;
  sessionAttention: string;
  selectedRun: WorkspaceStore['workflowRuns'][number] | undefined;
  wakeControl: ReturnType<typeof useCoordinatorWake>;
  workers: Session[];
  continueCoordinator: (session: Session) => Promise<void>;
  finishingWorktree: boolean;
  folderBusy: boolean;
  sending: boolean;
  openPullRequestsNow: (handoff?: Session | null) => void;
  setFinishingWorktree: Dispatch<SetStateAction<boolean>>;
  openCreate: () => void;
  headerMenuActions: MenuAction[];
  headerActionsTrigger: RefObject<HTMLButtonElement | null>;
  cardRun: WorkflowRunSnapshot | undefined;
  cardOpen: boolean;
  toggleCard: (trigger: HTMLElement) => void;
  compactSessionHeader: boolean;
  panel: WorkspacePanel;
  openSkills: () => void;
  openFiles: () => void;
  supportsSessionChanges: (hostId: string) => boolean;
  openChanges: () => void;
  toggleHeaderPanel: (
    kind: 'terminal' | 'context',
    trigger: HTMLElement | null,
  ) => void;
  selectedReviews: Review[];
  reviewDecisionProps: {
    blockedReason: string;
    getBlockedReason: (
      review: Review,
    ) =>
      | ''
      | 'Connect this computer and sync its history before making a decision.'
      | 'Result review is available once this computer’s sessions and workers finish.';
    pending: Record<string, boolean>;
    decisionErrors: Record<string, string>;
    feedbacks: Record<string, string>;
    onFeedback: (reviewId: string, value: string) => void;
    onDecision: (
      review: Review,
      decision: DecideReviewInput['decision'],
      feedback: string,
    ) => undefined;
  };
  resultsOpen: boolean;
  setResultsOpen: Dispatch<SetStateAction<boolean>>;
  sessionTarget: string;
  setSessionTarget: Dispatch<SetStateAction<string>>;
  resultsTrigger: RefObject<HTMLButtonElement | null>;
  hostReviews: Review[];
  openDiff: (reviewId: string, path?: string) => void;
  contextTrigger: RefObject<HTMLButtonElement | null>;
  rememberDiffTrigger: (trigger: HTMLElement | null) => void;
};

export function SessionHeader({
  isFeatureVisible,
  headerRef,
  macWindowed,
  sidebarOpen,
  visiblePanel,
  sidebarToggleButton,
  selectedHostId,
  usageProps,
  navigationOpen,
  setNavigationOpen,
  navigationToggle,
  sidebarProps,
  parentSession,
  browsing,
  creating,
  select,
  panelBesideSession,
  branch,
  headerWorktree,
  breadcrumbDirectory,
  sessionPanels,
  selected,
  selectedApps,
  portOwner,
  automationView,
  openAutomations,
  workflowPage,
  setWorkflowPage,
  costsView,
  creationGroupName,
  workflowsView,
  workflowsEditor,
  pullRequestsView,
  inbox,
  automationJob,
  forkSource,
  selectNow,
  setMessageTarget,
  selectedKey,
  pullRequestBlockedReason,
  reviewingSessionPullRequest,
  headerIconSize,
  closeDiff,
  reviewPullRequest,
  store,
  offersFinishAfterMerge,
  setMergeTarget,
  selectedAccount,
  selectedComputer,
  sessionAttention,
  selectedRun,
  wakeControl,
  workers,
  continueCoordinator,
  finishingWorktree,
  folderBusy,
  sending,
  openPullRequestsNow,
  setFinishingWorktree,
  openCreate,
  headerMenuActions,
  headerActionsTrigger,
  cardRun,
  cardOpen,
  toggleCard,
  compactSessionHeader,
  panel,
  openSkills,
  openFiles,
  supportsSessionChanges,
  openChanges,
  toggleHeaderPanel,
  selectedReviews,
  reviewDecisionProps,
  resultsOpen,
  setResultsOpen,
  sessionTarget,
  setSessionTarget,
  resultsTrigger,
  hostReviews,
  openDiff,
  contextTrigger,
  rememberDiffTrigger,
}: SessionHeaderProps) {
  return (
    <header
      ref={headerRef}
      className={cn(
        'drag-region flex h-(--shell-topbar-height) shrink-0 items-center gap-1.5 pr-[calc(var(--shell-gutter)+var(--titlebar-inset-right))] pl-[calc(0.5rem+var(--titlebar-inset-left))]',
        macWindowed
          ? sidebarOpen
            ? 'md:pl-(--sidebar-inset)'
            : 'md:pl-(--mac-titlebar-padding)'
          : 'md:pl-[max(0.5rem,calc(var(--shell-brand-end)-var(--sidebar-extent)))]',
        visiblePanel === 'pull-request'
          ? 'gap-0.5 pr-(--shell-gutter)'
          : visiblePanel &&
              'min-[1200px]:gap-0.5 min-[1200px]:pr-(--shell-gutter)',
      )}
    >
      {macWindowed && !sidebarOpen && (
        <>
          {sidebarToggleButton}
          <BrandWordmark className="mr-2 hidden select-none md:block" />
        </>
      )}
      <div className="md:hidden">
        <ProviderUsage
          key={`${selectedHostId}/compact`}
          layout="account"
          popoverSide="bottom"
          {...usageProps}
        />
      </div>
      <MobileNavigation
        navigationOpen={navigationOpen}
        setNavigationOpen={setNavigationOpen}
        navigationToggle={navigationToggle}
        sidebarProps={sidebarProps}
      />
      {parentSession && !browsing && !creating && (
        <IconButton
          size={32}
          label="Back to parent session"
          onClick={() => select(entityKey(parentSession))}
        >
          <ArrowLeft />
        </IconButton>
      )}
      <Breadcrumb
        aria-label="Breadcrumb"
        className={cn(
          '@container/breadcrumb flex-1 px-1',
          panelBesideSession ? 'min-w-48' : 'min-w-24',
        )}
      >
        <BreadcrumbList>
          {creating && branch && (
            <BreadcrumbItem className="min-w-0 shrink-0">
              <BranchChip branch={branch} worktree={headerWorktree} />
            </BreadcrumbItem>
          )}
          {breadcrumbDirectory !== null && !creating && (
            <>
              <BreadcrumbItem
                className={cn(
                  'hidden min-w-0 max-w-[min(20rem,50%)] shrink-0 items-center gap-1.5 text-muted-foreground',
                  panelBesideSession
                    ? '@min-[28rem]/breadcrumb:flex'
                    : '@min-[10rem]/breadcrumb:flex',
                )}
              >
                {breadcrumbDirectory ? (
                  <ProjectChip label={directoryLabel(breadcrumbDirectory)} />
                ) : (
                  <SquareDashed
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">
                  {breadcrumbDirectory
                    ? directoryLabel(breadcrumbDirectory)
                    : 'No project'}
                </span>
                <BranchChip branch={branch} worktree={headerWorktree} />
                {sessionPanels && selected && (
                  <RunningAppsChip
                    apps={selectedApps}
                    onOpen={openRunningApp}
                    owner={portOwner}
                    local={selected.hostId === 'local'}
                  />
                )}
              </BreadcrumbItem>
              <BreadcrumbSeparator
                className={cn(
                  'hidden',
                  panelBesideSession
                    ? '@min-[28rem]/breadcrumb:block'
                    : '@min-[10rem]/breadcrumb:block',
                )}
              />
            </>
          )}
          {automationView === 'detail' && (
            <>
              <BreadcrumbItem className="shrink-0">
                <BreadcrumbLink asChild>
                  <Button
                    type="button"
                    variant="quiet"

                    onClick={() => openAutomations()}
                  >
                    Automations
                  </Button>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          {workflowPage === 'flows' && (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Button
                    type="button"
                    variant="quiet"

                    onClick={() => setWorkflowPage('workflows')}
                  >
                    Workflows
                  </Button>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          <BreadcrumbItem className="flex min-w-0 flex-1 items-center gap-3">
            <BreadcrumbPage asChild>
              <h1
                title={!browsing && !creating ? selected?.title : undefined}
                className={cn(
                  'truncate text-ui font-semibold',
                  panelBesideSession ? 'min-w-[min(10rem,100%)]' : 'min-w-12',
                )}
              >
                {costsView
                  ? 'Costs'
                  : creating
                    ? creationGroupName
                      ? `New thread · ${creationGroupName}`
                      : 'New thread'
                    : workflowsView
                      ? workflowsEditor
                        ? `Graph editor · ${workflowsEditor.workflowName ?? 'New workflow'}`
                        : workflowPage === 'flows'
                          ? 'Flows'
                          : 'Workflows'
                      : pullRequestsView
                        ? 'Pull requests'
                        : inbox
                          ? 'Inbox'
                          : automationView === 'detail'
                            ? automationJob?.name
                            : automationView === 'list'
                              ? 'Automations'
                              : (selected?.title ?? 'New thread')}
              </h1>
            </BreadcrumbPage>
            {selected && forkSource && (
              <Button
                asChild
                variant="quiet"
                size="inline"
                className="min-w-0 shrink text-2xs"
              >
                <a
                  href={
                    forkSource.messageId
                      ? `#message-${forkSource.messageId}`
                      : '#'
                  }
                  onClick={event => {
                    event.preventDefault();
                    selectNow(hostKey(forkSource.sessionId, selected.hostId));
                    if (forkSource.messageId)
                      setMessageTarget({ id: forkSource.messageId });
                  }}
                >
                  <span className="truncate">
                    Forked from {forkSource.title}
                  </span>
                </a>
              </Button>
            )}
            {!browsing &&
              !creating &&
              selected &&
              sessionRoleLabel(selected) && (
                <span className="hidden text-2xs text-muted-foreground @min-[14rem]/breadcrumb:inline">
                  {sessionRoleLabel(selected)}
                </span>
              )}
            {!browsing && !creating && selected && window.nesvo && (
              <SessionPullRequest
                key={selectedKey}
                session={selected}
                unavailableReason={pullRequestBlockedReason(selected.hostId)}
                api={desktopApi(selected.hostId)}
                reviewing={reviewingSessionPullRequest}
                triggerSize={headerIconSize}
                onOpen={reference =>
                  reviewingSessionPullRequest
                    ? closeDiff()
                    : reviewPullRequest({
                        hostId: selected.hostId,
                        reference,
                      })
                }
                onLinked={session => store.merge([session])}
                onFinishAfterMerge={
                  offersFinishAfterMerge(selected)
                    ? () => setMergeTarget(selected)
                    : undefined
                }
              />
            )}
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      {!browsing && !creating && selectedAccount && (
        <Hint label={`Account: ${selectedAccount}`}>
          <Badge className={cn('max-w-28', panelBesideSession && 'shrink')}>
            <span className="truncate">{selectedAccount}</span>
          </Badge>
        </Hint>
      )}
      {sessionPanels &&
        (selectedHostId !== 'local' || !store.hostReady(selectedHostId)) && (
          <span className="max-w-32 truncate text-2xs text-muted-foreground">
            {selectedHostId !== 'local'
              ? (selectedComputer?.name ?? 'Remote')
              : ''}
            {!store.hostReady(selectedHostId) ? ' · Offline' : ''}
          </span>
        )}
      {!browsing &&
        !creating &&
        selected &&
        (sessionAttention ||
          (selected.status !== 'ready' &&
            !showsRunStatus(selected, selectedRun))) && (
          <span
            className={cn(
              'hidden shrink-0 text-2xs sm:inline',
              sessionAttention
                ? 'text-warning-foreground'
                : 'text-muted-foreground',
            )}
          >
            {sessionAttention || sessionStatusLabel(selected)}
          </span>
        )}
      {!browsing &&
        !creating &&
        !wakeControl.state?.pending &&
        selected?.coordinatorWait && (
          <CoordinatorWait
            key={selectedKey}
            session={selected}
            sessions={workers}
            enabled={
              store.hostReady(selectedHostId) &&
              !!selectedComputer?.capabilities.includes('coordinator-workers')
            }
            onContinue={() => continueCoordinator(selected)}
          />
        )}
      {finishingWorktree && headerWorktree && selected && window.nesvo && (
        <FinishWorktreeDialog
          key={selectedKey}
          sessionId={selected.id}
          worktree={headerWorktree}
          setupAvailable={
            store.hostReady(selectedHostId) &&
            !!selectedComputer?.capabilities.includes('session-worktree-tools')
          }
          api={desktopApi(selectedHostId)}
          blockedReason={
            !store.hostReady(selectedHostId)
              ? 'Connect this computer to finish the worktree.'
              : !selectedComputer?.capabilities.includes('session-worktrees')
                ? 'Update the host and reconnect to finish the worktree.'
                : folderBusy || sending
                  ? 'Wait for active work in this folder to finish.'
                  : ''
          }
          onFinished={(session, choice) => {
            store.merge([session]);
            if (choice === 'pull-request') openPullRequestsNow(session);
          }}
          onClose={() => setFinishingWorktree(false)}
        />
      )}
      <IconButton
        size={32}
        className="md:hidden"
        label="New session"
        shortcut={shortcutKeys('newSession')}
        onClick={openCreate}
      >
        <Plus />
      </IconButton>
      {headerMenuActions.length > 0 && (
        <OverflowMenu
          label="Session actions"
          actions={headerMenuActions}
          trigger={
            <IconButton
              ref={headerActionsTrigger}
              label="Session actions"
              size={headerIconSize}
              tooltipSide="bottom"
            >
              <MoreHorizontal />
            </IconButton>
          }
        />
      )}
      {cardRun ? (
        <WorkflowStatus run={cardRun} open={cardOpen} onToggle={toggleCard} />
      ) : (
        !compactSessionHeader && (
          <IconButton
            size={headerIconSize}
            label="Session details"
            pressed={cardOpen}
            aria-controls={cardOpen ? 'session-card' : undefined}
            data-session-card-trigger
            onClick={event => toggleCard(event.currentTarget)}
          >
            <Gauge />
          </IconButton>
        )
      )}
      {sessionPanels && !compactSessionHeader && (
        <IconButton
          size={headerIconSize}
          label="Open skills"
          pressed={panel === 'skills'}
          data-skills-trigger
          onClick={openSkills}
        >
          <BookOpen />
        </IconButton>
      )}
      {!browsing && !creating && selected && (
        <IconButton
          size={headerIconSize}
          label="Open files"
          shortcut={shortcutKeys('files')}
          pressed={panel === 'files'}
          onClick={openFiles}
        >
          <FolderOpen />
        </IconButton>
      )}
      {!browsing &&
        !creating &&
        selected &&
        !compactSessionHeader &&
        supportsSessionChanges(selectedHostId) && (
          <IconButton
            size={headerIconSize}
            label="Open changes"
            pressed={panel === 'changes'}
            onClick={openChanges}
          >
            <GitCompareArrows />
          </IconButton>
        )}
      {sessionPanels &&
        !compactSessionHeader &&
        selected?.provider === 'Claude Code' &&
        isFeatureVisible('session-terminal') && (
          <IconButton
            size={headerIconSize}
            label="Open Claude terminal"
            pressed={panel === 'terminal'}
            onClick={event =>
              toggleHeaderPanel('terminal', event.currentTarget)
            }
          >
            <SquareTerminal />
          </IconButton>
        )}
      {!browsing && !creating && selected && selectedReviews.length > 0 && (
        <SessionReviews
          key={selectedKey}
          {...reviewDecisionProps}
          open={resultsOpen}
          onOpenChange={open => {
            setResultsOpen(open);
            if (!open && sessionTarget.startsWith('review-'))
              setSessionTarget('');
          }}
          triggerRef={resultsTrigger}
          triggerSize={headerIconSize}
          reviews={selectedReviews}
          allReviews={hostReviews}
          focusedId={
            sessionTarget.startsWith('review-') ? sessionTarget.slice(7) : ''
          }
          onSession={select}
          onOpenDiff={(reviewId, path) => {
            openDiff(reviewId, path);
            rememberDiffTrigger(resultsTrigger.current);
            setResultsOpen(false);
          }}
        />
      )}
      {sessionPanels && !compactSessionHeader && (
        <IconButton
          size={headerIconSize}
          label="Open context"
          ref={contextTrigger}
          pressed={panel === 'context'}
          onClick={event => toggleHeaderPanel('context', event.currentTarget)}
        >
          <PanelRight />
        </IconButton>
      )}
    </header>
  );
}
