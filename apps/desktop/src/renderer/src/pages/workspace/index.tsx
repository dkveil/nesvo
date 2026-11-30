import { useRunningAppsEnabled } from '@/features/running-apps/use-running-apps-enabled';
import { HiddenFeatureNotice } from '@/features/feature-visibility/hidden-feature-notice';
import { useFeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import { useState } from 'react';
import type { Provider } from '@/entities/session';
import { useDefaultSessionFolders } from '@/features/default-session-folder';
import { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { useSessions } from './use-sessions';
import { useAttention } from './use-attention';
import { useBackgroundAttention } from './use-background-attention';
import { DRAFT_LIMIT_CHARACTERS } from './chat/draft-limit';
import { isAgentReviewSession } from './pull-requests/agent-review';
import {
  useNavigationState,
  resolveAutonomyMode,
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
  const {
    selectedId,
    setSelectedId,
    inbox,
    setInbox,
    costsView,
    setCostsView,
    showBudgets,
    setShowBudgets,
    automation,
    setAutomation,
    editor,
    setEditor,
    sessionTarget,
    setSessionTarget,
    panel,
    setPanel,
    pullRequestsView,
    setPullRequestsView,
    workflowPage,
    setWorkflowPage,
    workflowsView,
    workflowsSource,
    setWorkflowsSource,
    workflowsEditor,
    setWorkflowsEditor,
    newWorkflow,
    setNewWorkflow,
    editorDirty,
    setEditorDirty,
    leaveEditor,
    setLeaveEditor,
    diffTarget,
    setDiffTarget,
    navigationOpen,
    setNavigationOpen,
    creating,
    setCreating,
    navigationVersion,
  } = useNavigationState({ initialSessionProvider });
  const {
    terminalPending,
    setTerminalPending,
    terminalNames,
    setTerminalNames,
    terminalCommand,
    setTerminalCommand,
    terminalCommandError,
    setTerminalCommandError,
    transcriptImport,
    setTranscriptImport,
    errors,
    setErrors,
    restartTarget,
    setRestartTarget,
    resumeTarget,
    setResumeTarget,
    resumeError,
    setResumeError,
    bulkResumeOpen,
    setBulkResumeOpen,
    mergeTarget,
    setMergeTarget,
    forkTarget,
    setForkTarget,
    restartError,
    setRestartError,
    finishingWorktree,
    setFinishingWorktree,
    renameTarget,
    setRenameTarget,
    moveTarget,
    setMoveTarget,
    cleanupOpen,
    setCleanupOpen,
    deleteTarget,
    setDeleteTarget,
    threadActionPending,
    setThreadActionPending,
  } = useSessionActionState();
  const [feedbackNotice, setFeedbackNotice] = useState<{
    key: string;
    text: string;
    warning: boolean;
  } | null>(null);
  const {
    pullRequestHandoff,
    setPullRequestHandoff,
    pullRequestTarget,
    setPullRequestTarget,
    pullRequestLayout,
    setPullRequestLayout,
  } = usePullRequestState();
  const {
    definitionsRefresh,
    setDefinitionsRefresh,
    editorRunOverlay,
    workflowPending,
    setWorkflowPending,
    workflowErrors,
    setWorkflowErrors,
    workflowRequests,
  } = useWorkflowPageState({ workflowsEditor, store });
  const {
    shareTarget,
    setShareTarget,
    importOffers,
    setImportOffers,
    importFolders,
  } = useWorkflowImports({ workflowsSource, store });
  const {
    assistantDrawerHost,
    setAssistantDrawerHost,
    editorAssistantAdded,
    listAssistantAdded,
  } = useWorkflowAssistant({ workflowsEditor, store, workflowsSource });
  const browsing =
    inbox || costsView || workflowsView || pullRequestsView || !!automation;
  const isFeatureVisible = useFeatureVisibility();
  const [runningAppsSetting] = useRunningAppsEnabled();
  const runningAppsEnabled =
    runningAppsSetting && isFeatureVisible('running-apps');
  const {
    sidebar,
    setSidebar,
    sidebarOpen,
    macWindowed,
    sidebarShown,
    sidebarWidth,
    setSidebarWidth,
    viewportWidth,
    setViewportWidth,
    visibleSidebarWidth,
    sidebarToggle,
    navigationToggle,
    headerActionsTrigger,
  } = useSidebarLayout();
  const {
    fileLink,
    setFileLink,
    messageTarget,
    setMessageTarget,
    childWork,
    setChildWork,
    cardTrigger,
    diffTrigger,
    resultsOpen,
    setResultsOpen,
    resultsTrigger,
    contextTrigger,
    cardOpen,
    repositoryReviewKey,
    setRepositoryReviewKey,
    rememberDiffTrigger,
  } = useSessionPanelState({ panel });
  const {
    creationGroup,
    setCreationGroup,
    threadRequest,
    pendingCreation,
    threadSetup,
    setThreadSetup,
  } = useSessionStartState({ initialSessionProvider, defaultFolders });
  const {
    accountSettingsHostId,
    setAccountSettingsHostId,
    settingsPage,
    setSettingsPage,
    changedSetupHosts,
    setChangedSetupHosts,
    editProfileRouting,
    setEditProfileRouting,
    setupReviewDirectory,
    setSetupReviewDirectory,
    authoritySettings,
    setAuthoritySettings,
  } = useSettingsState();
  const {
    drafts,
    setDrafts,
    selectedSkills,
    setSelectedSkills,
    modelSelections,
    setModelSelections,
    clearModelSelection,
    modeSelections,
    setModeSelections,
    clearModeSelection,
  } = useDraftState();
  const { seen, setSeen } = useSeenSessions({ store });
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
  const {
    compactTarget,
    setCompactTarget,
    clearAttempt,
    clearing,
    compactError,
    setCompactError,
  } = useConversationActionState();
  const { sending, setSending, sendingRef, sendAttempts, stopping } =
    useSendState();
  const {
    draftVersions,
    composerAttachments,
    newThreadDraftKey,
    newThreadAttachmentKey,
    newThreadReferenceKey,
    fileReferences,
    referenceDraft,
    attachmentDraft,
    changeDraft,
    changeSkill,
  } = useComposerDrafts({ threadSetup, setDrafts, setSelectedSkills });
  const {
    automationPending,
    setAutomationPending,
    automationErrors,
    setAutomationErrors,
    runRequests,
    automations,
    jobOf,
    isAutomationSession,
    automationErrorKey,
    automationLabel,
  } = useAutomationsState({ store });
  const computerAutonomy = useComputerAutonomy(store.computers);
  const { inboxLink, setInboxLink, inboxRules, inboxGateRules, parentStages } =
    useInboxState({ store });
  const { routeOf } = getInboxRoute({ store, inboxRules });
  const {
    selected,
    selectedKey,
    openSession,
    loadEarlier,
    unreadKeys,
    selectedHostId,
    selectedComputer,
    orchestration,
  } = useSelectedSession({
    store,
    selectedId,
    messageTarget,
    browsing,
    creating,
    setSeen,
    seen,
  });
  const { withAutonomyMode } = resolveAutonomyMode({ computerAutonomy, store });
  const {
    guardEditor,
    select,
    selectNow,
    openInbox,
    openInboxNow,
    openWorkflows,
    openFlows,
    openPullRequests,
    openPullRequestsNow,
    openAutomations,
    openCreate,
    openCreateInGroup,
    openCosts,
    openCostsView,
  } = useWorkspaceNavigation({
    workflowsView,
    workflowsEditor,
    editorDirty,
    setLeaveEditor,
    setEditor,
    setNewWorkflow,
    navigationVersion,
    setPanel,
    setDiffTarget,
    setCreating,
    setSelectedId,
    setSessionTarget,
    setResultsOpen,
    setMessageTarget,
    setInbox,
    setCostsView,
    setWorkflowPage,
    setPullRequestsView,
    setAutomation,
    setNavigationOpen,
    setInboxLink,
    setWorkflowsSource,
    creating,
    selected,
    threadSetup,
    setWorkflowsEditor,
    panel,
    setPullRequestHandoff,
    setCreationGroup,
    setThreadSetup,
    withAutonomyMode,
    defaultFolders,
    setShowBudgets,
  });
  useAttention(store.sessions, key => selectNow(key));
  const { pendingModeOf, autonomy, fullAccessTarget, setFullAccessTarget } =
    useConversationAutonomy({
      selectedHostId,
      supportsAutonomy,
      computerAutonomy,
      supportsModes,
      modeSelections,
    });
  const {
    workflowAutonomy,
    workflowFullAccess,
    setWorkflowFullAccess,
    confirmedWorkflow,
    rememberWorkflowConfirmation,
  } = useWorkflowAutonomy({
    workflowsEditor,
    selectedHostId,
    supportsAutonomy,
  });
  const { hostReviews, selectedReviews } = useSelectedReviews({
    selected,
    store,
    selectedHostId,
  });
  const { profileCatalog, profilesFor, accountLabel, selectedAccount } =
    useWorkspaceProfiles({ store, selected });
  const { settingsComputer, settingsHostId } = useSettingsComputer({
    store,
    accountSettingsHostId,
    creating,
    threadSetup,
    selectedHostId,
  });
  const settingsComputerSelect = (
    <SettingsComputerSelect
      store={store}
      settingsHostId={settingsHostId}
      setAccountSettingsHostId={setAccountSettingsHostId}
    />
  );
  const {
    coordinatorChildren,
    wakeControl,
    flowWake,
    inspectedChild,
    inspectChild,
  } = useCoordinatorContext({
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
  const { usage, usageProps, connection } = useWorkspaceUsage({
    store,
    selectedHostId,
    selected,
    selectedComputer,
  });
  const {
    supportsMcpTrust,
    isolatedMcp,
    mcpConfiguration,
    externalReceipt,
    setExternalReceipt,
    externalEntries,
    reviewRepository,
    mcpConnections,
    parentSession,
    workers,
    hostSessions,
    subsessions,
    subsessionActivity,
    selectedProfileStatus,
    sessionStatuses,
    selectedProviderState,
    activeRun,
    sessionRecipe,
    folderBusy,
    blockingSession,
    selectedRun,
    selectedRunSteps,
    operationEnabled,
  } = useConversationContext({
    selectedComputer,
    selected,
    selectedHostId,
    connection,
    supportsMcp,
    store,
  });
  const { diffReview, visiblePanel, cardSession, cardRun } =
    useVisibleSessionPanel({
      browsing,
      diffTarget,
      store,
      selected,
      selectedHostId,
      editor,
      automation,
      panel,
      creating,
      selectedRun,
    });
  const {
    headerRef,
    panelBesideSession,
    compactSessionHeader,
    headerIconSize,
  } = useHeaderSizing({ cardSession, visiblePanel, viewportWidth });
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
    useSidebarLayoutEffects({
      sidebarOpen,
      sidebarWidth,
      setViewportWidth,
      setSidebar,
      sidebarToggle,
    });
  const {
    palette,
    setPalette,
    historySearch,
    setHistorySearch,
    openHistorySearch,
    openPalette,
  } = usePaletteState();
  const { sessionFilter, setSessionFilter, lastSelection } = useSessionFilter({
    selectedKey,
  });
  const { filterKeys } = useSessionFilterKeys({
    store,
    inboxRules,
    inboxGateRules,
  });
  const { sessionAttention } = getSessionAttention({
    selected,
    filterKeys,
    selectedKey,
    selectedReviews,
  });
  useBackgroundAttention(store.sessions, filterKeys['needs-me'], key =>
    select(key),
  );
  const {
    panelTrigger,
    openDiff,
    openFiles,
    openChanges,
    closeCard,
    openCard,
    toggleCard,
    closeDiff,
    openSkills,
  } = useSessionPanels({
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
  const { openPullRequest, reviewPullRequest, openPullRequestSurface } =
    createPullRequestNavigation({
      diffTrigger,
      panelTrigger,
      setPullRequestTarget,
      setPullRequestLayout,
      setPanel,
      openPullRequestsNow,
      selected,
    });
  const {
    assistantChangesFor,
    assistantRefusalsFor,
    loadAssistantChanges,
    stopAssistantSession,
    undoAssistantChange,
    assistantAddedAutomations,
    canOpenAssistantChange,
    openAssistantChange,
    assistantDock,
    refreshAfterAssistant,
  } = createWorkflowAssistantDock({
    store,
    automations,
    setDefinitionsRefresh,
    openAutomations,
    guardEditor,
    navigationVersion,
    setPanel,
    setDiffTarget,
    setCreating,
    setInbox,
    setCostsView,
    setAutomation,
    setWorkflowPage,
    setPullRequestsView,
    setNavigationOpen,
    setWorkflowsSource,
    setWorkflowsEditor,
    assistantDrawerHost,
    editor,
    newWorkflow,
    automation,
    select,
    openSession,
  });
  const {
    assignWorkflow,
    openWorkflowEditor,
    runAssignedWorkflow,
    createWorkflow,
    controlWorkflow,
    stopWorkflowRun,
  } = createWorkflowActions({
    setErrors,
    store,
    guardEditor,
    navigationVersion,
    setPanel,
    setDiffTarget,
    setCreating,
    setInbox,
    setCostsView,
    setAutomation,
    setWorkflowPage,
    setPullRequestsView,
    setNavigationOpen,
    setWorkflowsSource,
    setWorkflowsEditor,
    select,
    setNewWorkflow,
    selectedRun,
    workflowRequests,
    setWorkflowPending,
    setWorkflowErrors,
  });
  const {
    openRuleChanges,
    openRulePullRequest,
    openInboxDiff,
    replyToQuestion,
  } = createInboxActions({
    guardEditor,
    selectNow,
    setPanel,
    openPullRequestSurface,
    openDiff,
    store,
  });
  const {
    deliver,
    canSteerSelected,
    send,
    resend,
    changeQueued,
    editQueued,
    stop,
  } = useSendMessage({
    sendAttempts,
    sendingRef,
    setSending,
    setFeedbackNotice,
    setErrors,
    supportsInlineAttachments,
    store,
    selected,
    orchestration,
    selectedComputer,
    pendingModeOf,
    modelSelections,
    selectedKey,
    selectedSkills,
    composerAttachments,
    fileReferences,
    connection,
    folderBusy,
    selectedProviderState,
    drafts,
    draftVersions,
    setDrafts,
    clearModelSelection,
    clearModeSelection,
    setSelectedSkills,
    changeDraft,
    setModelSelections,
    setModeSelections,
    stopping,
  });
  const {
    startThread,
    startWorkflowTask,
    threadBusyReason,
    creationGroupName,
  } = useSessionStart({
    threadSetup,
    draftVersions,
    newThreadDraftKey,
    newThreadReferenceKey,
    threadRequest,
    sendingRef,
    store,
    navigationVersion,
    creationGroup,
    pendingCreation,
    computerAutonomy,
    setCreationGroup,
    supportsSessionWorkflow,
    assignWorkflow,
    composerAttachments,
    fileReferences,
    setDrafts,
    newThreadAttachmentKey,
    setSelectedSkills,
    select,
    deliver,
  });
  const {
    approvalPending,
    delegationPending,
    parentPending,
    stages,
    respondApproval,
    restartingWorkers,
    workerRestartErrors,
    continueWorkers,
    continueCoordinator,
    decideSessionParent,
    decideDelegation,
    decideWorkerPlan,
  } = useApprovals({ store, setErrors, selectedHostId, autonomy });
  const { reviewDecisionProps } = useReviewDecisions({
    store,
    sending,
    select,
    setErrors,
  });
  const {
    runningAutomations,
    stopAutomationRun,
    automationBusy,
    automationComputers,
    automationJob,
    automationView,
    runBlockedReason,
    runAutomationNow,
    decideAutomationStart,
    resolveAutomation,
    setAutomationActive,
    deleteAutomation,
    openAutomationEditor,
    createAutomation,
    editorJob,
    automationNotices,
    latestRun,
  } = createAutomationsPage({
    store,
    isAutomationSession,
    stopWorkflowRun,
    stop,
    setAutomationErrors,
    automationErrorKey,
    setErrors,
    automationLabel,
    automation,
    automations,
    setAutomationPending,
    hostOffline,
    automationPending,
    runRequests,
    openAutomations,
    setEditor,
    navigationVersion,
    editor,
  });
  const {
    pullRequestsAvailable,
    pullRequestBlockedReason,
    pullRequestApi,
    linkedSessions,
    checkoutSession,
    agentReviewBlockedReason,
    reviewDirectory,
    threadTarget,
    sendToSession,
  } = usePullRequests({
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
  const {
    housekeeping,
    cleanupAvailable,
    openCleanup,
    cleanupBusyKeys,
    forkSession,
    chooseFork,
    restartSession,
    resumeSession,
    resumeFromList,
    bulkResumeCandidates,
    latestSession,
    offersFinishAfterMerge,
    mergedCleanup,
    openResume,
  } = useHousekeepingActions({
    store,
    openCreateInGroup,
    setNavigationOpen,
    setCleanupOpen,
    filterKeys,
    setThreadActionPending,
    select,
    setErrors,
    setForkTarget,
    setRestartError,
    setModeSelections,
    setModelSelections,
    setRestartTarget,
    setResumeError,
    setResumeTarget,
    supportsResume,
    supportsMergedCleanup,
  });
  const {
    compactSession,
    managedSession,
    threadActionBusy,
    runConversationCommand,
  } = useConversationActions({
    setThreadActionPending,
    setCompactError,
    store,
    setErrors,
    threadActionPending,
    supportsCompaction,
    clearing,
    navigationVersion,
    clearAttempt,
    select,
  });
  const {
    sessionConversationActions,
    threadActions,
    canOpenInTerminal,
    openInTerminal,
    handOffToTerminal,
    returnFromTerminal,
    exportAction,
    deleteAction,
    headerActions,
  } = createSessionActions({
    managedSession,
    supportsCompaction,
    supportsSessionFork,
    supportsResume,
    threadActionBusy,
    openResume,
    compactSession,
    setCompactError,
    setCompactTarget,
    setRestartError,
    setRestartTarget,
    chooseFork,
    offersFinishAfterMerge,
    setMergeTarget,
    terminalPending,
    store,
    setErrors,
    setTerminalCommandError,
    setTerminalCommand,
    setTerminalPending,
    setTerminalNames,
    terminalCommand,
    setDeleteTarget,
    browsing,
    creating,
    selected,
    selectedHostId,
    selectedKey,
    setFinishingWorktree,
  });
  const { sessionCommands, paletteSessionActions } = createSessionCommands({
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
  const { checkMessageFile, selectedApps, portOwner } = useMessageFileLinks({
    selected,
    store,
    selectedHostId,
    runningApps,
    hostSessions,
  });
  const { sidebarProps } = getSidebarProps({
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
  });
  const {
    goToSession,
    stepSession,
    nextNeedsMe,
    lastSession,
    isWide,
    jumpToSection,
  } = useSessionNavigation({
    store,
    sessionFilter,
    filterKeys,
    select,
    selectedKey,
    browsing,
    creating,
    lastSelection,
    setSidebarOpen,
  });
  const sessionPanels = !browsing && !creating && !!selected;
  const { reviewingSessionPullRequest, reviewSessionPullRequest } =
    getSessionPullRequest({
      sessionPanels,
      selected,
      panel,
      pullRequestLayout,
      pullRequestsView,
      pullRequestTarget,
      reviewPullRequest,
    });
  const { toggleHeaderPanel, headerMenuActions } = createHeaderMenu({
    isFeatureVisible,
    panel,
    closeDiff,
    diffTrigger,
    setPanel,
    compactSessionHeader,
    cardRun,
    headerActionsTrigger,
    toggleCard,
    openSkills,
    supportsSessionChanges,
    selectedHostId,
    openChanges,
    selected,
    headerActions,
  });
  useHeaderShortcuts({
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
  });
  const { paletteCommands } = createPaletteCommands({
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
  });
  const { showingNewThread, breadcrumbDirectory, breadcrumbHostId } =
    useWorkspaceHeading({
      creating,
      browsing,
      selected,
      store,
      threadSetup,
      selectedHostId,
    });
  const { setupComputer, setupDrift, setupChangedHere } = useSettingsSetup({
    store,
    breadcrumbHostId,
    settingsPage,
    changedSetupHosts,
  });
  const {
    readBranch,
    headerWorktree,
    branch,
    finishedWorktree,
    providerIssue,
  } = useWorkspaceHeader({
    store,
    breadcrumbHostId,
    showingNewThread,
    browsing,
    selected,
    breadcrumbDirectory,
    parentSession,
    creating,
    selectedProviderState,
  });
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
        palette={palette}
        paletteCommands={paletteCommands}
        store={store}
        filterKeys={filterKeys}
        paletteSessionActions={paletteSessionActions}
        goToSession={goToSession}
        setPalette={setPalette}
      />
      <SessionActionDialogs
        forkTarget={forkTarget}
        forkSession={forkSession}
        setForkTarget={setForkTarget}
        resumeTarget={resumeTarget}
        resumeError={resumeError}
        resumeSession={resumeSession}
        store={store}
        setResumeTarget={setResumeTarget}
        setRestartError={setRestartError}
        setRestartTarget={setRestartTarget}
        restartTarget={restartTarget}
        restartSession={restartSession}
        restartError={restartError}
        terminalCommand={terminalCommand}
        setTerminalCommand={setTerminalCommand}
        terminalCommandError={terminalCommandError}
        handOffToTerminal={handOffToTerminal}
        renameTarget={renameTarget}
        setRenameTarget={setRenameTarget}
        housekeeping={housekeeping}
        moveTarget={moveTarget}
        setMoveTarget={setMoveTarget}
        bulkResumeOpen={bulkResumeOpen}
        setBulkResumeOpen={setBulkResumeOpen}
        bulkResumeCandidates={bulkResumeCandidates}
        resumeFromList={resumeFromList}
        cleanupOpen={cleanupOpen}
        setCleanupOpen={setCleanupOpen}
        cleanupBusyKeys={cleanupBusyKeys}
        mergedCleanup={mergedCleanup}
        mergeTarget={mergeTarget}
        latestSession={latestSession}
        setMergeTarget={setMergeTarget}
        deleteTarget={deleteTarget}
        setDeleteTarget={setDeleteTarget}
        compactTarget={compactTarget}
        compactError={compactError}
        compactSession={compactSession}
        setCompactTarget={setCompactTarget}
        historySearch={historySearch}
        setHistorySearch={setHistorySearch}
        guardEditor={guardEditor}
        selectNow={selectNow}
        setMessageTarget={setMessageTarget}
        setTranscriptImport={setTranscriptImport}
        transcriptImport={transcriptImport}
        profilesFor={profilesFor}
        select={select}
      />
      <AppSidebar
        multipleComputers={store.computers.length > 1}
        sidebarOpen={sidebarOpen}
        macWindowed={macWindowed}
        sidebarToggleButton={sidebarToggleButton}
        sidebarProps={sidebarProps}
        costsView={costsView}
        openCosts={openCosts}
        computerAutonomy={computerAutonomy}
        selectedHostId={selectedHostId}
        setAccountSettingsHostId={setAccountSettingsHostId}
        setSettingsPage={setSettingsPage}
        usageProps={usageProps}
        sidebarShown={sidebarShown}
        visibleSidebarWidth={visibleSidebarWidth}
        readBranch={readBranch}
        setSidebarWidth={setSidebarWidth}
        viewportWidth={viewportWidth}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <SessionHeader
          isFeatureVisible={isFeatureVisible}
          headerRef={headerRef}
          macWindowed={macWindowed}
          sidebarOpen={sidebarOpen}
          visiblePanel={visiblePanel}
          sidebarToggleButton={sidebarToggleButton}
          selectedHostId={selectedHostId}
          usageProps={usageProps}
          navigationOpen={navigationOpen}
          setNavigationOpen={setNavigationOpen}
          navigationToggle={navigationToggle}
          sidebarProps={sidebarProps}
          parentSession={parentSession}
          browsing={browsing}
          creating={creating}
          select={select}
          panelBesideSession={panelBesideSession}
          branch={branch}
          headerWorktree={headerWorktree}
          breadcrumbDirectory={breadcrumbDirectory}
          sessionPanels={sessionPanels}
          selected={selected}
          selectedApps={selectedApps}
          portOwner={portOwner}
          automationView={automationView}
          openAutomations={openAutomations}
          workflowPage={workflowPage}
          setWorkflowPage={setWorkflowPage}
          costsView={costsView}
          creationGroupName={creationGroupName}
          workflowsView={workflowsView}
          workflowsEditor={workflowsEditor}
          pullRequestsView={pullRequestsView}
          inbox={inbox}
          automationJob={automationJob}
          forkSource={forkSource}
          selectNow={selectNow}
          setMessageTarget={setMessageTarget}
          selectedKey={selectedKey}
          pullRequestBlockedReason={pullRequestBlockedReason}
          reviewingSessionPullRequest={reviewingSessionPullRequest}
          headerIconSize={headerIconSize}
          closeDiff={closeDiff}
          reviewPullRequest={reviewPullRequest}
          store={store}
          offersFinishAfterMerge={offersFinishAfterMerge}
          setMergeTarget={setMergeTarget}
          selectedAccount={selectedAccount}
          selectedComputer={selectedComputer}
          sessionAttention={sessionAttention}
          selectedRun={selectedRun}
          wakeControl={wakeControl}
          workers={workers}
          continueCoordinator={continueCoordinator}
          finishingWorktree={finishingWorktree}
          folderBusy={folderBusy}
          sending={sending}
          openPullRequestsNow={openPullRequestsNow}
          setFinishingWorktree={setFinishingWorktree}
          openCreate={openCreate}
          headerMenuActions={headerMenuActions}
          headerActionsTrigger={headerActionsTrigger}
          cardRun={cardRun}
          cardOpen={cardOpen}
          toggleCard={toggleCard}
          compactSessionHeader={compactSessionHeader}
          panel={panel}
          openSkills={openSkills}
          openFiles={openFiles}
          supportsSessionChanges={supportsSessionChanges}
          openChanges={openChanges}
          toggleHeaderPanel={toggleHeaderPanel}
          selectedReviews={selectedReviews}
          reviewDecisionProps={reviewDecisionProps}
          resultsOpen={resultsOpen}
          setResultsOpen={setResultsOpen}
          sessionTarget={sessionTarget}
          setSessionTarget={setSessionTarget}
          resultsTrigger={resultsTrigger}
          hostReviews={hostReviews}
          openDiff={openDiff}
          contextTrigger={contextTrigger}
          rememberDiffTrigger={rememberDiffTrigger}
        />
        <ShellBanners
          isFeatureVisible={isFeatureVisible}
          store={store}
          providerIssue={providerIssue}
          selected={selected}
          setSettingsPage={setSettingsPage}
          setupChangedHere={setupChangedHere}
          setupComputer={setupComputer}
          setupDrift={setupDrift}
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
              threadSetup={threadSetup}
              drafts={drafts}
              newThreadDraftKey={newThreadDraftKey}
              changeDraft={changeDraft}
              attachmentDraft={attachmentDraft}
              newThreadAttachmentKey={newThreadAttachmentKey}
              referenceDraft={referenceDraft}
              newThreadReferenceKey={newThreadReferenceKey}
              setThreadSetup={setThreadSetup}
              store={store}
              defaultFolders={defaultFolders}
              profilesFor={profilesFor}
              setSettingsPage={setSettingsPage}
              setAccountSettingsHostId={setAccountSettingsHostId}
              setSetupReviewDirectory={setSetupReviewDirectory}
              threadBusyReason={threadBusyReason}
              branch={branch}
              setCreationGroup={setCreationGroup}
              select={select}
              startThread={startThread}
              startWorkflowTask={startWorkflowTask}
            />
          ) : workflowsView && workflowsEditor ? (
            <WorkflowEditorPane
              workflowsEditor={workflowsEditor}
              store={store}
              workflowAutonomy={workflowAutonomy}
              selected={selected}
              setWorkflowsEditor={setWorkflowsEditor}
              setEditorDirty={setEditorDirty}
              setShareTarget={setShareTarget}
              setWorkflowFullAccess={setWorkflowFullAccess}
              editorRunOverlay={editorRunOverlay}
              openInbox={openInbox}
              select={select}
              editorAssistantAdded={editorAssistantAdded}
              assistantChangesFor={assistantChangesFor}
              assistantRefusalsFor={assistantRefusalsFor}
              automations={automations}
              openSession={openSession}
              stopAssistantSession={stopAssistantSession}
              undoAssistantChange={undoAssistantChange}
              canOpenAssistantChange={canOpenAssistantChange}
              loadAssistantChanges={loadAssistantChanges}
              openAssistantChange={openAssistantChange}
            />
          ) : workflowPage === 'flows' ? (
            <WorkflowFlowsPane
              store={store}
              flowWake={flowWake}
              inboxRules={inboxRules}
              routeOf={routeOf}
              select={select}
              setInboxLink={setInboxLink}
              openInboxNow={openInboxNow}
            />
          ) : workflowsView ? (
            <WorkflowDefinitionsPane
              setAssistantDrawerHost={setAssistantDrawerHost}
              store={store}
              workflowsSource={workflowsSource}
              definitionsRefresh={definitionsRefresh}
              listAssistantAdded={listAssistantAdded}
              setWorkflowsSource={setWorkflowsSource}
              setWorkflowPage={setWorkflowPage}
              setNewWorkflow={setNewWorkflow}
              setWorkflowsEditor={setWorkflowsEditor}
              setShareTarget={setShareTarget}
              assistantDock={assistantDock}
              refreshAfterAssistant={refreshAfterAssistant}
            />
          ) : pullRequestsView ? (
            <PullRequestsPane
              pullRequestHandoff={pullRequestHandoff}
              store={store}
              selected={selected}
              pullRequestApi={pullRequestApi}
              panel={panel}
              pullRequestTarget={pullRequestTarget}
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
              reviewDecisionProps={reviewDecisionProps}
              inboxGateRules={inboxGateRules}
              inboxLink={inboxLink}
              inboxRules={inboxRules}
              openRuleChanges={openRuleChanges}
              openRulePullRequest={openRulePullRequest}
              routeOf={routeOf}
              computerAutonomy={computerAutonomy}
              store={store}
              select={select}
              automations={automations}
              automationPending={automationPending}
              automationErrors={automationErrors}
              openAutomations={openAutomations}
              decideAutomationStart={decideAutomationStart}
              resolveAutomation={resolveAutomation}
              errors={errors}
              approvalPending={approvalPending}
              delegationPending={delegationPending}
              parentPending={parentPending}
              continueCoordinator={continueCoordinator}
              openInboxDiff={openInboxDiff}
              replyToQuestion={replyToQuestion}
              stages={stages}
              decideSessionParent={decideSessionParent}
              respondApproval={respondApproval}
              decideDelegation={decideDelegation}
              jobOf={jobOf}
              isAutomationSession={isAutomationSession}
              runningAutomations={runningAutomations}
              automationBusy={automationBusy}
              automationErrorKey={automationErrorKey}
              agentReviewSession={isAgentReviewSession}
            />
          ) : automationView ? (
            <AutomationsPane
              setAssistantDrawerHost={setAssistantDrawerHost}
              automations={automations}
              store={store}
              latestRun={latestRun}
              automationNotices={automationNotices}
              automationPending={automationPending}
              automationErrors={automationErrors}
              automationComputers={automationComputers}
              runBlockedReason={runBlockedReason}
              createAutomation={createAutomation}
              openAutomations={openAutomations}
              runAutomationNow={runAutomationNow}
              setAutomationActive={setAutomationActive}
              assistantAddedAutomations={assistantAddedAutomations}
              workflowsSource={workflowsSource}
              assistantDock={assistantDock}
              refreshAfterAssistant={refreshAfterAssistant}
            />
          ) : selected ? (
            <ConversationPane
              visiblePanel={visiblePanel}
              selectedKey={selectedKey}
              selected={selected}
              stages={stages}
              sessionTarget={sessionTarget}
              messageTarget={messageTarget}
              workers={workers}
              selectedApps={selectedApps}
              selectedComputer={selectedComputer}
              pullRequestApi={pullRequestApi}
              reviewPullRequest={reviewPullRequest}
              openFiles={openFiles}
              setFileLink={setFileLink}
              checkMessageFile={checkMessageFile}
              store={store}
              select={select}
              inboxRules={inboxRules}
              guardEditor={guardEditor}
              setInboxLink={setInboxLink}
              openInboxNow={openInboxNow}
              openDiff={openDiff}
              orchestration={orchestration}
              wakeControl={wakeControl}
              coordinatorChildren={coordinatorChildren}
              inspectChild={inspectChild}
              feedbackNotice={feedbackNotice}
              canSteerSelected={canSteerSelected}
              subsessionActivity={subsessionActivity}
              selectedHostId={selectedHostId}
              stop={stop}
              sessionRecipe={sessionRecipe}
              routeOf={routeOf}
              reviewDecisionProps={reviewDecisionProps}
              openInboxDiff={openInboxDiff}
              replyToQuestion={replyToQuestion}
              parentStages={parentStages}
              approvalPending={approvalPending}
              respondApproval={respondApproval}
              openRuleChanges={openRuleChanges}
              openRulePullRequest={openRulePullRequest}
              operationEnabled={operationEnabled}
              delegationPending={delegationPending}
              restartingWorkers={restartingWorkers}
              workerRestartErrors={workerRestartErrors}
              continueWorkers={continueWorkers}
              decideDelegation={decideDelegation}
              decideWorkerPlan={decideWorkerPlan}
              drafts={drafts}
              selectedSkills={selectedSkills}
              changeSkill={changeSkill}
              sending={sending}
              finishedWorktree={finishedWorktree}
              terminalNames={terminalNames}
              terminalPending={terminalPending}
              returnFromTerminal={returnFromTerminal}
              folderBusy={folderBusy}
              connection={connection}
              selectedProviderState={selectedProviderState}
              blockingSession={blockingSession}
              isAutomationSession={isAutomationSession}
              automationBusy={automationBusy}
              goToSession={goToSession}
              activeRun={activeRun}
              errors={errors}
              openCostsView={openCostsView}
              changeDraft={changeDraft}
              send={send}
              runConversationCommand={runConversationCommand}
              referenceDraft={referenceDraft}
              changeQueued={changeQueued}
              editQueued={editQueued}
              resend={resend}
              sessionStatuses={sessionStatuses}
              selectedProfileStatus={selectedProfileStatus}
              modelSelections={modelSelections}
              setModelSelections={setModelSelections}
              autonomy={autonomy}
              pendingModeOf={pendingModeOf}
              computerAutonomy={computerAutonomy}
              setModeSelections={setModeSelections}
              setFullAccessTarget={setFullAccessTarget}
              supportsModes={supportsModes}
              attachmentDraft={attachmentDraft}
              supportsSessionWorkflow={supportsSessionWorkflow}
              assignWorkflow={assignWorkflow}
              openWorkflowEditor={openWorkflowEditor}
              loadEarlier={loadEarlier}
              sessionConversationActions={sessionConversationActions}
              supportsMcpTrust={supportsMcpTrust}
              isolatedMcp={isolatedMcp}
              mcpConfiguration={mcpConfiguration}
              setRepositoryReviewKey={setRepositoryReviewKey}
              externalEntries={externalEntries}
              setExternalReceipt={setExternalReceipt}
              mcpConnections={mcpConnections}
              supportsMcp={supportsMcp}
              setAccountSettingsHostId={setAccountSettingsHostId}
              setSettingsPage={setSettingsPage}
            />
          ) : (
            <EmptyConversationPane store={store} />
          )}
          <ConversationDetails
            selectedKey={selectedKey}
            repositoryReviewKey={repositoryReviewKey}
            creating={creating}
            reviewRepository={reviewRepository}
            mcpConfiguration={mcpConfiguration}
            setRepositoryReviewKey={setRepositoryReviewKey}
            externalReceipt={externalReceipt}
            selectedHostId={selectedHostId}
            externalEntries={externalEntries}
            setExternalReceipt={setExternalReceipt}
          />
        </main>
      </div>
      <AutomationDetailPane
        automationView={automationView}
        automationJob={automationJob}
        editor={editor}
        automation={automation}
        openAutomations={openAutomations}
        store={store}
        automations={automations}
        automationPending={automationPending}
        automationErrors={automationErrors}
        runBlockedReason={runBlockedReason}
        hostOffline={hostOffline}
        runAutomationNow={runAutomationNow}
        openInbox={openInbox}
        setAutomationActive={setAutomationActive}
        setAccountSettingsHostId={setAccountSettingsHostId}
        setSettingsPage={setSettingsPage}
        openAutomationEditor={openAutomationEditor}
        deleteAutomation={deleteAutomation}
        stopAutomationRun={stopAutomationRun}
        resolveAutomation={resolveAutomation}
        select={select}
      />
      <SessionSidePanels
        cardOpen={cardOpen}
        selectedComputer={selectedComputer}
        connection={connection}
        cardSession={cardSession}
        cardRun={cardRun}
        branch={branch}
        pullRequestApi={pullRequestApi}
        pullRequestBlockedReason={pullRequestBlockedReason}
        reviewPullRequest={reviewPullRequest}
        setSettingsPage={setSettingsPage}
        openFiles={openFiles}
        supportsAutonomy={supportsAutonomy}
        contextTrigger={contextTrigger}
        setPanel={setPanel}
        store={store}
        supportsSessionChanges={supportsSessionChanges}
        openChanges={openChanges}
        runAssignedWorkflow={runAssignedWorkflow}
        closeCard={closeCard}
        selectedRunSteps={selectedRunSteps}
        selectedHostId={selectedHostId}
        workflowPending={workflowPending}
        workflowErrors={workflowErrors}
        controlWorkflow={controlWorkflow}
        openInbox={openInbox}
        select={select}
        subsessions={subsessions}
        stop={stop}
        selectedApps={selectedApps}
        portOwner={portOwner}
        usage={usage}
        orchestration={orchestration}
        coordinatorChildren={coordinatorChildren}
        wakeControl={wakeControl}
        panel={panel}
        selected={selected}
        childWork={childWork}
        inspectedChild={inspectedChild}
        closeDiff={closeDiff}
        selectNow={selectNow}
        setMessageTarget={setMessageTarget}
        openDiff={openDiff}
        browsing={browsing}
        creating={creating}
        autonomy={autonomy}
        selectedKey={selectedKey}
        openPullRequestSurface={openPullRequestSurface}
        sessionRecipe={sessionRecipe}
        diffReview={diffReview}
        diffTarget={diffTarget}
        setDiffTarget={setDiffTarget}
        agentCommentsFor={agentCommentsFor}
        fileLink={fileLink}
        rememberDiffTrigger={rememberDiffTrigger}
      />
      <PullRequestSidePanel
        panel={panel}
        pullRequestTarget={pullRequestTarget}
        creating={creating}
        pullRequestsView={pullRequestsView}
        browsing={browsing}
        selected={selected}
        pullRequestApi={pullRequestApi}
        closeDiff={closeDiff}
        pullRequestLayout={pullRequestLayout}
        openPullRequestSurface={openPullRequestSurface}
        pullRequestBlockedReason={pullRequestBlockedReason}
        agentReviewBlockedReason={agentReviewBlockedReason}
        reviewDirectory={reviewDirectory}
        select={select}
        setSettingsPage={setSettingsPage}
        checkoutSession={checkoutSession}
        threadTarget={threadTarget}
        sendToSession={sendToSession}
        agentCommentsFor={agentCommentsFor}
        linkedSessions={linkedSessions}
        selectedKey={selectedKey}
        selectNow={selectNow}
        setPanel={setPanel}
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
        shareTarget={shareTarget}
        setShareTarget={setShareTarget}
        importOffers={importOffers}
        importFolders={importFolders}
        setImportOffers={setImportOffers}
        setDefinitionsRefresh={setDefinitionsRefresh}
        openWorkflowEditor={openWorkflowEditor}
        newWorkflow={newWorkflow}
        store={store}
        setSettingsPage={setSettingsPage}
        createWorkflow={createWorkflow}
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
        workflowFullAccess={workflowFullAccess}
        setWorkflowFullAccess={setWorkflowFullAccess}
        confirmedWorkflow={confirmedWorkflow}
        store={store}
        fullAccessTarget={fullAccessTarget}
        setFullAccessTarget={setFullAccessTarget}
        setModeSelections={setModeSelections}
        rememberWorkflowConfirmation={rememberWorkflowConfirmation}
      />
      {
        <SettingsModal
          settingsPage={settingsPage}
          setAuthoritySettings={setAuthoritySettings}
          setEditProfileRouting={setEditProfileRouting}
          setSetupReviewDirectory={setSetupReviewDirectory}
          setSettingsPage={setSettingsPage}
          navigationToggle={navigationToggle}
          connection={connection}
          selectedComputer={selectedComputer}
          selectedHostId={selectedHostId}
          store={store}
          settingsComputerSelect={settingsComputerSelect}
          settingsHostId={settingsHostId}
          settingsComputer={settingsComputer}
          profilesFor={profilesFor}
          defaultFolders={defaultFolders}
          computerAutonomy={computerAutonomy}
          automations={automations}
          sidebarProps={sidebarProps}
          supportsAutonomy={supportsAutonomy}
          autonomy={autonomy}
          guardEditor={guardEditor}
          onOpenOnboarding={onOpenOnboarding}
          authoritySettings={authoritySettings}
          editProfileRouting={editProfileRouting}
          setupReviewDirectory={setupReviewDirectory}
          select={select}
          profileCatalog={profileCatalog}
        />
      }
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
