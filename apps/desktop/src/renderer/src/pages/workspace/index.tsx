import { useRunningAppsEnabled } from '@/features/running-apps/use-running-apps-enabled';
import { HiddenFeatureNotice } from '@/features/feature-visibility/hidden-feature-notice';
import { useFeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import type { Provider } from '@/entities/session';
import { useDefaultSessionFolders } from '@/features/default-session-folder';
import { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { useSessions } from './model/use-sessions';
import { useAttention } from './shell/use-attention';
import { useBackgroundAttention } from './shell/use-background-attention';
import { DRAFT_LIMIT_CHARACTERS } from './chat/draft-limit';
import { isAgentReviewSession } from './pull-requests/agent-review';
import {
  useNavigationState,
  useWorkspaceNavigation,
} from './model/use-workspace-navigation';
import {
  useSeenSessions,
  useSelectedSession,
} from './model/use-selected-session';
import { useHostCapabilities } from './model/use-host-capabilities';
import { useWorkspaceLocation } from './model/use-workspace-location';
import { useWorkspaceUsage } from './model/use-workspace-usage';
import {
  getSessionAttention,
  useSessionFilterKeys,
} from './model/use-session-filter-keys';
import { getInboxRoute } from './model/use-pending-actions';
import { SettingsModal } from './settings/settings-modal';
import { SettingsComputerSelect } from './settings/settings-computer-select';
import { useDraftState, useComposerDrafts } from './chat/use-composer-drafts';
import { useSendState, useSendMessage } from './chat/use-send-message';
import {
  useSessionStartState,
  useSessionStart,
} from './chat/use-session-start';
import { useApprovals } from './chat/use-approvals';
import {
  useReviewDecisions,
  useSelectedReviews,
} from './chat/use-review-decisions';
import {
  useSessionPanelState,
  useSessionPanels,
  useVisibleSessionPanel,
} from './chat/use-session-panels';
import {
  useConversationAutonomy,
  useCoordinatorContext,
  useConversationContext,
} from './chat/use-conversation-context';
import {
  useConversationActionState,
  useConversationActions,
} from './chat/use-conversation-actions';
import { useMessageFileLinks } from './chat/use-message-file-links';
import { NewThreadPane } from './chat/new-thread-pane';
import {
  ConversationPane,
  EmptyConversationPane,
  ConversationDetails,
} from './chat/conversation-pane';
import {
  SessionSidePanels,
  SessionToolPanels,
} from './chat/session-side-panels';
import { FullAccessDialogs } from './chat/full-access-dialogs';
import {
  useSettingsState,
  useSettingsComputer,
  useSettingsSetup,
} from './settings/use-settings-state';
import { useWorkspaceProfiles } from './model/use-workspace-profiles';
import { AuthoritySettingsProvider } from './settings/authority-settings-provider';
import { useWorkflowImports } from './workflows/use-workflow-imports';
import { useWorkflowAssistant } from './workflows/use-workflow-assistant';
import { createWorkflowAssistantDock } from './workflows/workflow-assistant-dock';
import {
  useWorkflowPageState,
  createWorkflowActions,
  useWorkflowAutonomy,
} from './workflows/use-workflow-pages';
import {
  WorkflowEditorPane,
  WorkflowFlowsPane,
  WorkflowDefinitionsPane,
} from './workflows/workflow-pages';
import {
  WorkflowDialogs,
  LeaveWorkflowEditorDialog,
} from './workflows/workflow-dialogs';
import {
  usePullRequestState,
  createPullRequestNavigation,
  usePullRequests,
  getSessionPullRequest,
} from './pull-requests/use-pull-requests';
import { PullRequestsPane } from './pull-requests/pull-requests-pane';
import { PullRequestSidePanel } from './pull-requests/pull-request-side-panel';
import { useAutomationsState } from './operations/automations/use-automations-page';
import { createAutomationsPage } from './operations/automations/automations-page';
import {
  useInboxState,
  createInboxActions,
} from './operations/inbox/use-inbox-page';
import { AutomationsPane } from './operations/automations/automations-pane';
import { AutomationDetailPane } from './operations/automations/automation-detail-pane';
import { AutomationEditorDialog } from './operations/automations/automation-editor-dialog';
import { InboxPane } from './operations/inbox/inbox-pane';
import { CostsPane } from './operations/costs/costs-pane';
import {
  useSidebarLayout,
  useSidebarLayoutEffects,
} from './shell/use-sidebar-layout';
import {
  useHeaderSizing,
  useHeaderShortcuts,
  useWorkspaceHeading,
  useWorkspaceHeader,
} from './shell/use-header-menu';
import { usePaletteState } from './shell/use-command-palette';
import {
  useSessionFilter,
  useSessionNavigation,
} from './shell/use-session-navigation';
import {
  useSessionActionState,
  useHousekeepingActions,
} from './shell/use-session-actions';
import { createSessionActions } from './shell/session-actions';
import {
  createSessionCommands,
  createPaletteCommands,
} from './shell/command-palette';
import { useWorkspaceRunningApps } from './shell/use-running-apps';
import { getSidebarProps } from './shell/use-sidebar-props';
import { createHeaderMenu } from './shell/header-menu';
import { createSidebarToggle } from './shell/sidebar-toggle';
import { WorkspaceFrame } from './shell/workspace-frame';
import { WorkspaceCommandPalette } from './shell/command-palette-dialog';
import { SessionActionDialogs } from './shell/session-action-dialogs';
import { Panel } from '@/shared/ui/panel';
import { AppSidebar } from './shell/app-sidebar';
import { SessionHeader } from './shell/session-header';
import { ShellBanners } from './shell/shell-banners';

export function Workspace({
  onOpenOnboarding,
  initialSessionProvider,
}: {
  onOpenOnboarding: () => void;
  initialSessionProvider?: Provider | null;
}) {
  const store = useSessions();
  const defaultFolders = useDefaultSessionFolders(store.computers);
  const navigation = useNavigationState({ initialSessionProvider });
  const {
    selectedId,
    inbox,
    costsView,
    showBudgets,
    automation,
    editor,
    setEditor,
    sessionTarget,
    panel,
    setPanel,
    pullRequestsView,
    workflowPage,
    workflowsView,
    workflowsSource,
    workflowsEditor,
    setWorkflowsEditor,
    newWorkflow,
    setNewWorkflow,
    setEditorDirty,
    leaveEditor,
    setLeaveEditor,
    browsing,
    diffTarget,
    setDiffTarget,
    navigationOpen,
    setNavigationOpen,
    creating,
    navigationVersion,
  } = navigation;
  const sessionActionState = useSessionActionState();
  const {
    terminalPending,
    terminalNames,
    errors,
    setErrors,
    setBulkResumeOpen,
    setMergeTarget,
    finishingWorktree,
    setFinishingWorktree,
    setRenameTarget,
    setMoveTarget,
    threadActionPending,
    setThreadActionPending,
  } = sessionActionState;
  const pullRequestState = usePullRequestState();
  const { setPullRequestHandoff, pullRequestTarget } = pullRequestState;
  const workflowState = useWorkflowPageState({ workflowsEditor, store });
  const {
    definitionsRefresh,
    setDefinitionsRefresh,
    editorRunOverlay,
    workflowPending,
    workflowErrors,
    setWorkflowErrors,
  } = workflowState;
  const workflowImports = useWorkflowImports({ workflowsSource, store });
  const { setShareTarget } = workflowImports;
  const workflowAssistant = useWorkflowAssistant({
    workflowsEditor,
    store,
    workflowsSource,
  });
  const { assistantDrawerHost, setAssistantDrawerHost, editorAssistantAdded } =
    workflowAssistant;
  const isFeatureVisible = useFeatureVisibility();
  const [runningAppsSetting] = useRunningAppsEnabled();
  const runningAppsEnabled =
    runningAppsSetting && isFeatureVisible('running-apps');
  const sidebarLayout = useSidebarLayout();
  const {
    sidebar,
    sidebarOpen,
    macWindowed,
    viewportWidth,
    visibleSidebarWidth,
    sidebarToggle,
    navigationToggle,
    headerActionsTrigger,
  } = sidebarLayout;
  const panelState = useSessionPanelState({ panel });
  const {
    setFileLink,
    messageTarget,
    setMessageTarget,
    childWork,
    setChildWork,
    cardTrigger,
    diffTrigger,
    setResultsOpen,
    cardOpen,
    repositoryReviewKey,
    setRepositoryReviewKey,
    rememberDiffTrigger,
  } = panelState;
  const threadCreation = useSessionStartState({
    initialSessionProvider,
    defaultFolders,
  });
  const { threadSetup } = threadCreation;
  const settings = useSettingsState();
  const {
    accountSettingsHostId,
    setAccountSettingsHostId,
    settingsPage,
    setSettingsPage,
    changedSetupHosts,
    setChangedSetupHosts,
    setSetupReviewDirectory,
    setAuthoritySettings,
  } = settings;
  const draftState = useDraftState();
  const {
    drafts,
    setDrafts,
    setSelectedSkills,
    setModelSelections,
    modeSelections,
    setModeSelections,
  } = draftState;
  const seenSessions = useSeenSessions({ store });
  const {
    supportsSessionWorkflow,
    supportsMcp,
    supportsSessionFork,
    supportsResume,
    supportsMergedCleanup,
    supportsCompaction,
    supportsInlineAttachments,
    agentCommentsFor,
    supportsSessionChanges,
    supportsModes,
    supportsAutonomy,
    hostOffline,
  } = useHostCapabilities({ store });
  const conversationActionState = useConversationActionState();
  const sendState = useSendState();
  const { feedbackNotice, sending, sendingRef } = sendState;
  const composer = useComposerDrafts({
    threadSetup,
    setDrafts,
    setSelectedSkills,
  });
  const { changeDraft } = composer;
  const automationState = useAutomationsState({ store });
  const {
    automationPending,
    automationErrors,
    automations,
    isAutomationSession,
  } = automationState;
  const computerAutonomy = useComputerAutonomy(store.computers);
  const inboxState = useInboxState({ store });
  const { setInboxLink, inboxRules } = inboxState;
  const { routeOf } = getInboxRoute({ store, inboxRules });
  const selection = useSelectedSession({
    ...seenSessions,
    store,
    selectedId,
    messageTarget,
    browsing,
    creating,
  });
  const {
    selected,
    selectedKey,
    openSession,
    selectedHostId,
    selectedComputer,
    orchestration,
  } = selection;
  const navigationActions = useWorkspaceNavigation({
    ...navigation,
    ...threadCreation,
    workflowsEditor,
    setResultsOpen,
    setMessageTarget,
    setInboxLink,
    selected,
    setPullRequestHandoff,
    computerAutonomy,
    store,
    defaultFolders,
  });
  const {
    guardEditor,
    select,
    selectNow,
    openInbox,
    openInboxNow,
    openPullRequestsNow,
    openAutomations,
    openCreate,
    openCreateInGroup,
    openCosts,
    openCostsView,
  } = navigationActions;
  useAttention(store.sessions, key => selectNow(key));
  const conversationAutonomy = useConversationAutonomy({
    selectedHostId,
    supportsAutonomy,
    computerAutonomy,
    supportsModes,
    modeSelections,
  });
  const { pendingModeOf, autonomy } = conversationAutonomy;
  const workflowAutonomyState = useWorkflowAutonomy({
    workflowsEditor,
    selectedHostId,
    supportsAutonomy,
  });
  const selectedResultReviews = useSelectedReviews({
    selected,
    store,
    selectedHostId,
  });
  const { selectedReviews } = selectedResultReviews;
  const profiles = useWorkspaceProfiles({ store, selected });
  const { profilesFor, selectedAccount } = profiles;
  const settingsScope = useSettingsComputer({
    store,
    accountSettingsHostId,
    creating,
    threadSetup,
    selectedHostId,
  });
  const { settingsHostId } = settingsScope;
  const settingsComputerSelect = (
    <SettingsComputerSelect
      store={store}
      settingsHostId={settingsHostId}
      setAccountSettingsHostId={setAccountSettingsHostId}
    />
  );
  const coordinator = useCoordinatorContext({
    selected,
    store,
    orchestration,
    workflowPage,
    selectedHostId,
    childWork,
    setDiffTarget,
    setChildWork,
    setPanel,
    rememberDiffTrigger,
  });
  const { wakeControl, flowWake } = coordinator;
  const { usage, usageProps, connection } = useWorkspaceUsage({
    store,
    selectedHostId,
    selected,
    selectedComputer,
  });
  const conversation = useConversationContext({
    selectedComputer,
    selected,
    selectedHostId,
    connection,
    supportsMcp,
    store,
  });
  const {
    parentSession,
    workers,
    hostSessions,
    subsessions,
    selectedProviderState,
    sessionRecipe,
    folderBusy,
    selectedRun,
    selectedRunSteps,
  } = conversation;
  const sessionPanelsView = useVisibleSessionPanel({
    ...navigation,
    store,
    selected,
    selectedHostId,
    selectedRun,
  });
  const { diffReview, visiblePanel, cardRun, sessionPanels } =
    sessionPanelsView;
  const headerSizing = useHeaderSizing({ ...sessionPanelsView, viewportWidth });
  const { compactSessionHeader } = headerSizing;
  useWorkspaceLocation({
    store,
    selectedKey,
    inbox,
    automation,
    panel,
    diffReview,
    diffTarget,
  });
  const { setSidebarOpen, settleSidebar, toggleSidebar } =
    useSidebarLayoutEffects({ ...sidebarLayout });
  const paletteState = usePaletteState();
  const { openHistorySearch } = paletteState;
  const sessionFilterState = useSessionFilter({ selectedKey });
  const { filterKeys } = useSessionFilterKeys({ ...inboxState, store });
  const { sessionAttention } = getSessionAttention({
    selected,
    filterKeys,
    selectedKey,
    selectedReviews,
  });
  useBackgroundAttention(store.sessions, filterKeys['needs-me'], key =>
    select(key),
  );
  const sessionPanelActions = useSessionPanels({
    cardOpen,
    cardTrigger,
    diffTrigger,
    setDiffTarget,
    setPanel,
    setFileLink,
    diffReview,
    store,
    selected,
    selectedHostId,
    panel,
    selectedRun,
    setWorkflowErrors,
  });
  const { panelTrigger, openDiff, openFiles, openCard, closeDiff } =
    sessionPanelActions;
  const pullRequestNavigation = createPullRequestNavigation({
    ...pullRequestState,
    diffTrigger,
    panelTrigger,
    setPanel,
    openPullRequestsNow,
    selected,
  });
  const { openPullRequest, reviewPullRequest, openPullRequestSurface } =
    pullRequestNavigation;
  const assistantActions = createWorkflowAssistantDock({
    ...navigation,
    store,
    automations,
    setDefinitionsRefresh,
    openAutomations,
    guardEditor,
    assistantDrawerHost,
    select,
    openSession,
  });
  const { assistantAddedAutomations, assistantDock, refreshAfterAssistant } =
    assistantActions;
  const workflowActions = createWorkflowActions({
    ...navigation,
    ...workflowState,
    setErrors,
    store,
    guardEditor,
    select,
    selectedRun,
  });
  const { assignWorkflow, stopWorkflowRun } = workflowActions;
  const inboxActions = createInboxActions({
    guardEditor,
    selectNow,
    setPanel,
    openPullRequestSurface,
    openDiff,
    store,
  });
  const messaging = useSendMessage({
    ...draftState,
    ...sendState,
    ...composer,
    ...selection,
    setErrors,
    supportsInlineAttachments,
    store,
    selected,
    pendingModeOf,
    connection,
    folderBusy,
    selectedProviderState,
  });
  const { deliver, stop } = messaging;
  const threadStart = useSessionStart({
    ...composer,
    ...threadCreation,
    sendingRef,
    store,
    navigationVersion,
    computerAutonomy,
    supportsSessionWorkflow,
    assignWorkflow,
    setDrafts,
    setSelectedSkills,
    select,
    deliver,
  });
  const { creationGroupName } = threadStart;
  const approvals = useApprovals({
    store,
    setErrors,
    selectedHostId,
    autonomy,
  });
  const { continueCoordinator } = approvals;
  const { reviewDecisionProps } = useReviewDecisions({
    store,
    sending,
    select,
    setErrors,
  });
  const automationActions = createAutomationsPage({
    ...automationState,
    store,
    stopWorkflowRun,
    stop,
    setErrors,
    automation,
    hostOffline,
    openAutomations,
    setEditor,
    navigationVersion,
    editor,
  });
  const {
    runningAutomations,
    automationBusy,
    automationComputers,
    automationJob,
    automationView,
    decideAutomationStart,
    resolveAutomation,
    editorJob,
  } = automationActions;
  const pullRequests = usePullRequests({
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
    draftLimitCharacters: DRAFT_LIMIT_CHARACTERS,
  });
  const { pullRequestsAvailable, pullRequestBlockedReason, pullRequestApi } =
    pullRequests;
  const housekeepingActions = useHousekeepingActions({
    ...sessionActionState,
    store,
    openCreateInGroup,
    setNavigationOpen,
    filterKeys,
    select,
    setModeSelections,
    setModelSelections,
    supportsResume,
    supportsMergedCleanup,
  });
  const {
    housekeeping,
    cleanupAvailable,
    openCleanup,
    chooseFork,
    bulkResumeCandidates,
    offersFinishAfterMerge,
    openResume,
  } = housekeepingActions;
  const conversationCommands = useConversationActions({
    ...conversationActionState,
    setThreadActionPending,
    store,
    setErrors,
    threadActionPending,
    supportsCompaction,
    navigationVersion,
    select,
  });
  const { compactSession, runConversationCommand } = conversationCommands;
  const sessionActions = createSessionActions({
    ...sessionActionState,
    ...conversationCommands,
    ...conversationActionState,
    supportsCompaction,
    supportsSessionFork,
    supportsResume,
    openResume,
    chooseFork,
    offersFinishAfterMerge,
    store,
    browsing,
    creating,
    selected,
    selectedHostId,
    selectedKey,
  });
  const {
    sessionConversationActions,
    threadActions,
    handOffToTerminal,
    returnFromTerminal,
    deleteAction,
    headerActions,
  } = sessionActions;
  const { sessionCommands, paletteSessionActions } = createSessionCommands({
    ...sessionActions,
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
    setRenameTarget,
    setMoveTarget,
    setFinishingWorktree,
    openCard,
    supportsMcp,
    setErrors,
  });
  const { forkSource, runningApps } = useWorkspaceRunningApps({
    runningAppsEnabled,
    browsing,
    creating,
    selected,
    store,
    sidebarOpen,
    viewportWidth,
    navigationOpen,
  });
  const messageLinks = useMessageFileLinks({
    selected,
    store,
    selectedHostId,
    runningApps,
    hostSessions,
  });
  const { sidebarProps } = getSidebarProps({
    ...navigation,
    ...navigationActions,
    ...selection,
    ...inboxState,
    ...profiles,
    ...sessionFilterState,
    runningApps,
    threadActions,
    deleteAction,
    housekeeping,
    cleanupAvailable,
    openCleanup,
    bulkResumeCandidates,
    setBulkResumeOpen,
    store,
    threadSetup,
    setSettingsPage,
    automations,
    routeOf,
    openHistorySearch,
    automationComputers,
    pullRequestsAvailable,
    filterKeys,
  });
  const sessionNavigation = useSessionNavigation({
    ...sessionFilterState,
    store,
    filterKeys,
    select,
    selectedKey,
    browsing,
    creating,
    setSidebarOpen,
  });
  const { goToSession } = sessionNavigation;
  const sessionPullRequests = getSessionPullRequest({
    ...pullRequestState,
    sessionPanels,
    selected,
    panel,
    pullRequestsView,
    reviewPullRequest,
  });
  const { reviewingSessionPullRequest, reviewSessionPullRequest } =
    sessionPullRequests;
  const headerMenu = createHeaderMenu({
    isFeatureVisible,
    ...sessionPanelActions,
    panel,
    diffTrigger,
    setPanel,
    compactSessionHeader,
    cardRun,
    headerActionsTrigger,
    supportsSessionChanges,
    selectedHostId,
    selected,
    headerActions,
  });
  useHeaderShortcuts({
    ...sessionNavigation,
    ...sessionPanelActions,
    ...sessionPanelsView,
    ...paletteState,
    ...sessionPullRequests,
    toggleSidebar,
    openCreate,
    setSettingsPage,
    panel,
    selected,
    stop,
  });
  const { paletteCommands } = createPaletteCommands({
    ...navigationActions,
    ...sessionPanelActions,
    ...sessionActions,
    ...sessionNavigation,
    selected,
    store,
    selectedHostId,
    automationComputers,
    pullRequestsAvailable,
    setSettingsPage,
    onOpenOnboarding,
    toggleSidebar,
    sidebarOpen,
    sessionPanels,
    reviewSessionPullRequest,
    openHistorySearch,
    cleanupAvailable,
    openCleanup,
    bulkResumeCandidates,
    setBulkResumeOpen,
    browsing,
    creating,
    filterKeys,
    sessionCommands,
  });
  const heading = useWorkspaceHeading({
    creating,
    browsing,
    selected,
    store,
    threadSetup,
    selectedHostId,
  });
  const { showingNewThread, breadcrumbDirectory, breadcrumbHostId } = heading;
  const setup = useSettingsSetup({
    store,
    breadcrumbHostId,
    settingsPage,
    changedSetupHosts,
  });
  const header = useWorkspaceHeader({
    ...heading,
    store,
    browsing,
    selected,
    parentSession,
    creating,
    selectedProviderState,
  });
  const { readBranch, branch, finishedWorktree, providerIssue } = header;
  const { sidebarToggleButton } = createSidebarToggle({
    sidebarToggle,
    macWindowed,
    sidebarOpen,
    toggleSidebar,
  });
  const workspace = (
    <WorkspaceFrame
      macWindowed={macWindowed}
      sidebar={sidebar}
      settleSidebar={settleSidebar}
      sidebarOpen={sidebarOpen}
      visibleSidebarWidth={visibleSidebarWidth}
    >
      <WorkspaceCommandPalette
        isFeatureVisible={isFeatureVisible}
        {...paletteState}
        paletteCommands={paletteCommands}
        store={store}
        filterKeys={filterKeys}
        paletteSessionActions={paletteSessionActions}
        goToSession={goToSession}
      />
      <SessionActionDialogs
        {...sessionActionState}
        {...housekeepingActions}
        {...conversationActionState}
        {...paletteState}
        store={store}
        handOffToTerminal={handOffToTerminal}
        compactSession={compactSession}
        guardEditor={guardEditor}
        selectNow={selectNow}
        setMessageTarget={setMessageTarget}
        profilesFor={profilesFor}
        select={select}
      />
      <AppSidebar
        multipleComputers={store.computers.length > 1}
        {...sidebarLayout}
        sidebarToggleButton={sidebarToggleButton}
        sidebarProps={sidebarProps}
        costsView={costsView}
        openCosts={openCosts}
        computerAutonomy={computerAutonomy}
        selectedHostId={selectedHostId}
        setAccountSettingsHostId={setAccountSettingsHostId}
        setSettingsPage={setSettingsPage}
        usageProps={usageProps}
        readBranch={readBranch}
      />
      <Panel asChild>
        <div className="flex-1 overflow-hidden">
          <SessionHeader
            isFeatureVisible={isFeatureVisible}
            {...navigation}
            {...panelState}
            {...sessionPanelActions}
            {...navigationActions}
            {...headerSizing}
            {...selection}
            {...sessionPanelsView}
            {...selectedResultReviews}
            {...messageLinks}
            {...headerMenu}
            {...header}
            macWindowed={macWindowed}
            sidebarOpen={sidebarOpen}
            sidebarToggleButton={sidebarToggleButton}
            usageProps={usageProps}
            navigationToggle={navigationToggle}
            sidebarProps={sidebarProps}
            parentSession={parentSession}
            breadcrumbDirectory={breadcrumbDirectory}
            selected={selected}
            automationView={automationView}
            creationGroupName={creationGroupName}
            workflowsEditor={workflowsEditor}
            automationJob={automationJob}
            forkSource={forkSource}
            pullRequestBlockedReason={pullRequestBlockedReason}
            reviewingSessionPullRequest={reviewingSessionPullRequest}
            reviewPullRequest={reviewPullRequest}
            store={store}
            offersFinishAfterMerge={offersFinishAfterMerge}
            setMergeTarget={setMergeTarget}
            selectedAccount={selectedAccount}
            sessionAttention={sessionAttention}
            selectedRun={selectedRun}
            wakeControl={wakeControl}
            workers={workers}
            continueCoordinator={continueCoordinator}
            finishingWorktree={finishingWorktree}
            folderBusy={folderBusy}
            sending={sending}
            setFinishingWorktree={setFinishingWorktree}
            headerActionsTrigger={headerActionsTrigger}
            supportsSessionChanges={supportsSessionChanges}
            reviewDecisionProps={reviewDecisionProps}
          />
          <ShellBanners
            isFeatureVisible={isFeatureVisible}
            {...setup}
            store={store}
            providerIssue={providerIssue}
            selected={selected}
            setSettingsPage={setSettingsPage}
            setChangedSetupHosts={setChangedSetupHosts}
            breadcrumbHostId={breadcrumbHostId}
            setAccountSettingsHostId={setAccountSettingsHostId}
          />
          <HiddenFeatureNotice
            className="mx-5 my-2 shrink-0"
            areas={[
              showingNewThread
                ? undefined
                : workflowsView
                  ? 'workflows'
                  : pullRequestsView
                    ? 'pull-requests'
                    : costsView
                      ? 'costs'
                      : !inbox && automationView
                        ? 'automations'
                        : undefined,
              panel === 'pull-request' ? 'pull-requests' : undefined,
            ]}
          />
          <main className="relative flex min-h-0 min-w-0 flex-1">
            {showingNewThread ? (
              <NewThreadPane
                {...composer}
                {...threadCreation}
                {...threadStart}
                drafts={drafts}
                store={store}
                defaultFolders={defaultFolders}
                profilesFor={profilesFor}
                setSettingsPage={setSettingsPage}
                setAccountSettingsHostId={setAccountSettingsHostId}
                setSetupReviewDirectory={setSetupReviewDirectory}
                branch={branch}
                select={select}
              />
            ) : workflowsView && workflowsEditor ? (
              <WorkflowEditorPane
                {...assistantActions}
                {...workflowAutonomyState}
                workflowsEditor={workflowsEditor}
                store={store}
                selected={selected}
                setWorkflowsEditor={setWorkflowsEditor}
                setEditorDirty={setEditorDirty}
                setShareTarget={setShareTarget}
                editorRunOverlay={editorRunOverlay}
                openInbox={openInbox}
                select={select}
                editorAssistantAdded={editorAssistantAdded}
                automations={automations}
                openSession={openSession}
              />
            ) : workflowPage === 'flows' ? (
              <WorkflowFlowsPane
                {...inboxState}
                store={store}
                flowWake={flowWake}
                routeOf={routeOf}
                select={select}
                openInboxNow={openInboxNow}
              />
            ) : workflowsView ? (
              <WorkflowDefinitionsPane
                {...navigation}
                {...workflowAssistant}
                store={store}
                definitionsRefresh={definitionsRefresh}
                setShareTarget={setShareTarget}
                assistantDock={assistantDock}
                refreshAfterAssistant={refreshAfterAssistant}
              />
            ) : pullRequestsView ? (
              <PullRequestsPane
                {...pullRequestState}
                store={store}
                selected={selected}
                pullRequestApi={pullRequestApi}
                panel={panel}
                openPullRequest={openPullRequest}
                setSettingsPage={setSettingsPage}
              />
            ) : costsView ? (
              <CostsPane
                store={store}
                selectedHostId={selectedHostId}
                showBudgets={showBudgets}
                select={select}
              />
            ) : inbox ? (
              <InboxPane
                {...approvals}
                {...automationState}
                {...inboxActions}
                {...inboxState}
                reviewDecisionProps={reviewDecisionProps}
                routeOf={routeOf}
                computerAutonomy={computerAutonomy}
                store={store}
                select={select}
                openAutomations={openAutomations}
                decideAutomationStart={decideAutomationStart}
                resolveAutomation={resolveAutomation}
                errors={errors}
                runningAutomations={runningAutomations}
                automationBusy={automationBusy}
                agentReviewSession={isAgentReviewSession}
              />
            ) : automationView ? (
              <AutomationsPane
                {...automationActions}
                setAssistantDrawerHost={setAssistantDrawerHost}
                automations={automations}
                store={store}
                automationPending={automationPending}
                automationErrors={automationErrors}
                openAutomations={openAutomations}
                assistantAddedAutomations={assistantAddedAutomations}
                workflowsSource={workflowsSource}
                assistantDock={assistantDock}
                refreshAfterAssistant={refreshAfterAssistant}
              />
            ) : selected ? (
              <ConversationPane
                {...conversation}
                {...approvals}
                {...messaging}
                {...draftState}
                {...selection}
                {...composer}
                {...inboxActions}
                {...inboxState}
                {...conversationAutonomy}
                {...coordinator}
                {...workflowActions}
                {...messageLinks}
                visiblePanel={visiblePanel}
                selected={selected}
                sessionTarget={sessionTarget}
                messageTarget={messageTarget}
                pullRequestApi={pullRequestApi}
                reviewPullRequest={reviewPullRequest}
                openFiles={openFiles}
                setFileLink={setFileLink}
                store={store}
                select={select}
                guardEditor={guardEditor}
                openInboxNow={openInboxNow}
                openDiff={openDiff}
                feedbackNotice={feedbackNotice}
                routeOf={routeOf}
                reviewDecisionProps={reviewDecisionProps}
                sending={sending}
                finishedWorktree={finishedWorktree}
                terminalNames={terminalNames}
                terminalPending={terminalPending}
                returnFromTerminal={returnFromTerminal}
                connection={connection}
                isAutomationSession={isAutomationSession}
                automationBusy={automationBusy}
                goToSession={goToSession}
                errors={errors}
                openCostsView={openCostsView}
                runConversationCommand={runConversationCommand}
                computerAutonomy={computerAutonomy}
                supportsModes={supportsModes}
                supportsSessionWorkflow={supportsSessionWorkflow}
                sessionConversationActions={sessionConversationActions}
                setRepositoryReviewKey={setRepositoryReviewKey}
                supportsMcp={supportsMcp}
                setAccountSettingsHostId={setAccountSettingsHostId}
                setSettingsPage={setSettingsPage}
              />
            ) : (
              <EmptyConversationPane store={store} />
            )}
            <ConversationDetails
              {...conversation}
              selectedKey={selectedKey}
              repositoryReviewKey={repositoryReviewKey}
              creating={creating}
              setRepositoryReviewKey={setRepositoryReviewKey}
              selectedHostId={selectedHostId}
            />
          </main>
        </div>
      </Panel>
      <AutomationDetailPane
        {...automationActions}
        editor={editor}
        automation={automation}
        openAutomations={openAutomations}
        store={store}
        automations={automations}
        automationPending={automationPending}
        automationErrors={automationErrors}
        hostOffline={hostOffline}
        openInbox={openInbox}
        setAccountSettingsHostId={setAccountSettingsHostId}
        setSettingsPage={setSettingsPage}
        select={select}
      />
      <SessionSidePanels
        {...navigation}
        {...panelState}
        {...sessionPanelActions}
        {...selection}
        {...coordinator}
        {...sessionPanelsView}
        {...pullRequestNavigation}
        {...workflowActions}
        {...messageLinks}
        connection={connection}
        branch={branch}
        pullRequestApi={pullRequestApi}
        pullRequestBlockedReason={pullRequestBlockedReason}
        setSettingsPage={setSettingsPage}
        supportsAutonomy={supportsAutonomy}
        store={store}
        supportsSessionChanges={supportsSessionChanges}
        selectedRunSteps={selectedRunSteps}
        workflowPending={workflowPending}
        workflowErrors={workflowErrors}
        openInbox={openInbox}
        select={select}
        subsessions={subsessions}
        stop={stop}
        usage={usage}
        selected={selected}
        selectNow={selectNow}
        autonomy={autonomy}
        sessionRecipe={sessionRecipe}
        agentCommentsFor={agentCommentsFor}
      />
      <PullRequestSidePanel
        {...pullRequests}
        {...navigation}
        {...pullRequestState}
        selected={selected}
        closeDiff={closeDiff}
        openPullRequestSurface={openPullRequestSurface}
        select={select}
        setSettingsPage={setSettingsPage}
        agentCommentsFor={agentCommentsFor}
        selectedKey={selectedKey}
        selectNow={selectNow}
        store={store}
      />
      <SessionToolPanels
        panel={panel}
        browsing={browsing}
        creating={creating}
        selected={selected}
        selectedKey={selectedKey}
        store={store}
        selectedHostId={selectedHostId}
        closeDiff={closeDiff}
        supportsSessionChanges={supportsSessionChanges}
        agentCommentsFor={agentCommentsFor}
      />
      <WorkflowDialogs
        {...workflowImports}
        {...workflowActions}
        setDefinitionsRefresh={setDefinitionsRefresh}
        newWorkflow={newWorkflow}
        store={store}
        setSettingsPage={setSettingsPage}
        setNewWorkflow={setNewWorkflow}
      />
      <AutomationEditorDialog
        editor={editor}
        editorJob={editorJob}
        automationComputers={automationComputers}
        store={store}
        setSettingsPage={setSettingsPage}
        automations={automations}
        navigationVersion={navigationVersion}
        setEditor={setEditor}
        openAutomations={openAutomations}
      />
      <FullAccessDialogs
        {...workflowAutonomyState}
        {...conversationAutonomy}
        store={store}
        setModeSelections={setModeSelections}
      />
      <SettingsModal
        {...settings}
        {...profiles}
        {...settingsScope}
        navigationToggle={navigationToggle}
        connection={connection}
        selectedComputer={selectedComputer}
        selectedHostId={selectedHostId}
        store={store}
        settingsComputerSelect={settingsComputerSelect}
        defaultFolders={defaultFolders}
        computerAutonomy={computerAutonomy}
        automations={automations}
        sidebarProps={sidebarProps}
        supportsAutonomy={supportsAutonomy}
        autonomy={autonomy}
        guardEditor={guardEditor}
        onOpenOnboarding={onOpenOnboarding}
        select={select}
      />
      <LeaveWorkflowEditorDialog
        leaveEditor={leaveEditor}
        setLeaveEditor={setLeaveEditor}
        setEditorDirty={setEditorDirty}
      />
    </WorkspaceFrame>
  );
  return (
    <AuthoritySettingsProvider
      guardEditor={guardEditor}
      setAuthoritySettings={setAuthoritySettings}
      setAccountSettingsHostId={setAccountSettingsHostId}
      setSettingsPage={setSettingsPage}
      children={workspace}
    />
  );
}
