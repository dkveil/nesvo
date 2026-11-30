import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { Badge } from '@/shared/ui/badge';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type TransitionEvent,
} from 'react';
import {
  type ConversationIdentity,
  type DesktopReview as Review,
  type DesktopSession as Session,
  type ForkSessionInput,
  type PullRequestReference,
  type WorkflowImportOffer,
  type WorkflowRun,
  isGroupableSession,
  type AssistantChange,
  terminalResume,
  type PromptSkill,
} from '@nesvo/contracts';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  BookOpen,
  FileDown,
  FolderCheck,
  ListChecks,
  FolderInput,
  FolderOpen,
  Gauge,
  GitCompareArrows,
  GitFork,
  GitMerge,
  GitPullRequest,
  Menu,
  PanelLeft,
  PanelRight,
  Pencil,
  Pin,
  PinOff,
  Plug,
  Plus,
  SquareDashed,
  SquareTerminal,
  Trash2,
} from 'lucide-react';
import {
  directoryLabel,
  errorDetail,
  providerModes,
  providerStatusLabel,
  sessionMarkdown,
  sessionMarkdownFileName,
  sessionRoleLabel,
  sessionStatusLabel,
  type Provider,
} from '@/entities/session';
import { showsRunStatus } from '@/entities/workflow';
import type { AssistantContext } from '@/widgets/workflow-assistant';
import {
  NewWorkflowDialog,
  type NewWorkflowDraft,
} from '@/features/new-workflow/new-workflow-dialog';
import { resolveGate } from '@/features/new-thread/workflow-choice';
import {
  AutomationEditor,
  automationValues,
  duplicateValues,
  newAutomationValues,
  type AutomationValues,
} from '@/features/edit-automation';
import { useDefaultSessionFolders } from '@/features/default-session-folder';
import { UpdateRailItem } from '@/features/desktop-updates/update-rail-item';
import { HistorySearchDialog } from '@/features/search-history';
import { ImportConversation } from '@/features/import-conversation';
import { ImportWorkflowDialog } from '@/features/import-workflow';
import {
  ShareWorkflowDialog,
  type ShareTarget,
} from '@/features/share-workflow';
import {
  CommandPalette,
  type PaletteCommand,
  type PaletteMode,
} from '@/features/command-palette';
import { SessionCleanup } from '@/features/clean-up-sessions';
import { SessionDeletion } from '@/features/delete-session';
import { RenameSessionDialog } from '@/features/rename-session';
import { MoveToGroupDialog } from '@/widgets/session-sidebar/move-to-group-dialog';
import { shortcutKeys } from '@/shared/lib/keyboard-shortcuts';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { TerminalCommandDialog } from '@/features/session-terminal';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { BranchChip } from '@/features/git-branch/branch-chip';
import { RunningAppsChip } from '@/features/running-apps/running-apps-chip';
import { useRunningApps } from '@/features/running-apps/use-running-apps';
import { useRunningAppsEnabled } from '@/features/running-apps/use-running-apps-enabled';
import { HiddenFeatureNotice } from '@/features/feature-visibility/hidden-feature-notice';
import { useFeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import { useGitBranch } from '@/features/git-branch/use-git-branch';
import { FinishWorktreeDialog } from '@/features/session-worktree/finish-worktree';
import { ForkWorktreeDialog } from '@/features/session-worktree/fork-worktree';
import { IconButton } from '@/shared/ui/icon-button';
import { ProjectChip } from '@/shared/ui/project-chip';
import { Separator } from '@/shared/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { StatusMessage } from '@/shared/ui/status-message';
import { CoordinatorWait } from '@/widgets/delegations/coordinator-wait';
import { WorkflowStatus } from '@/widgets/workflow-status';
import { ReviewInbox } from '@/widgets/review-inbox';
import { useInboxGateRules } from '@/widgets/review-inbox/use-inbox-gate-rules';
import { useInboxItems, type HostedInboxItem } from '@/features/inbox-rules';
import { useStageDecisions } from '@/widgets/session-stages';
import { AutonomyIndicator } from '@/features/computer-autonomy/autonomy-indicator';
import { AutonomyInbox } from '@/features/computer-autonomy/autonomy-inbox';
import { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import { SessionReviews } from '@/widgets/session-reviews';
import { NavigationRail } from '@/widgets/navigation-rail';
import { CostsView } from '@/widgets/costs';
import { SessionSidebar } from '@/widgets/session-sidebar';
import {
  RowActionsMenu,
  type RowAction,
} from '@/widgets/session-sidebar/row-actions-menu';
import { useHousekeeping } from './use-housekeeping';
import { BrandWordmark } from '@/shared/ui/brand-wordmark';
import { ProviderUsage } from '@/widgets/provider-rail';
import { LessonInbox } from '@/widgets/lesson-inbox';
import { Hint } from '@/shared/ui/tooltip';
import type { SettingsPage } from '@/widgets/settings';
import { AutomationDetail, AutomationList } from '@/widgets/automations';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import { cn } from '@/shared/lib/cn';
import { desktopApi, useSessions } from './use-sessions';
import { supportsScheduledJobs, useScheduledJobs } from './use-scheduled-jobs';
import { PanelStrip } from '@/shared/ui/panel';
import { useSetupDrift } from '@/widgets/settings/use-setup-drift';
import {
  AuthoritySettingsContext,
  type SettingsAuthorityReview,
} from '@/features/configuration/authority-review';
import { CompactInstructionsDialog } from '@/features/conversation-context/compact-instructions-dialog';
import { conversationActions } from '@/features/conversation-context/conversation-actions';
import { ResumeSessionDialog } from '@/features/resume-session/resume-session-dialog';
import { ResumeSessionsDialog } from '@/features/resume-session/resume-sessions-dialog';
import { resumeCandidates } from '@/features/resume-session/resume-candidates';
import { FinishAfterMergeDialog } from '@/features/merged-worktree-cleanup/finish-after-merge-dialog';
import {
  canFinishAfterMerge,
  mergedCleanupCandidates,
} from '@/features/merged-worktree-cleanup/merged-candidates';
import {
  cachedPullRequest,
  pullRequestsUnavailableReason,
  referenceKey,
  sameReference,
  type PullRequestTarget,
} from '@/entities/pull-request';
import { SessionPullRequest } from '@/features/session-pull-request';
import { PullRequestsView } from '@/widgets/pull-requests';
import type { PullRequestPanelLayout } from '@/widgets/pull-request';
import { useAttention } from './use-attention';
import { useBackgroundAttention } from './use-background-attention';
import { useProviderProfiles } from './use-provider-profiles';
import { readSidebarOpen, saveSidebarOpen } from './sidebar-preference';
import {
  readSessionFilter,
  saveSessionFilter,
} from './session-filter-preference';
import {
  focusSidebarSession,
  isSidebarSessionFocused,
  sidebarSection,
  sidebarSessionKeys,
} from './sidebar-order';
import { useWorkspaceShortcuts } from './use-workspace-shortcuts';
import {
  paletteSessions,
  visibleCommands,
  workspaceCommands,
} from './workspace-commands';
import { PanelPlaceholder } from './panel-placeholder';
import { SidebarResizer } from './sidebar-resizer';
import {
  clampSidebarWidth,
  readSidebarWidth,
  saveSidebarWidth,
} from './sidebar-width';
import { DRAFT_LIMIT_CHARACTERS } from './chat/draft-limit';
import { isAgentReviewSession } from './pull-requests/agent-review';
import { assistantAddedNames } from './workflows/assistant-names';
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
import {
  getInboxRoute,
  countPendingActions,
} from './model/use-pending-actions';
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

const PullRequestPanel = lazy(() => import('@/widgets/pull-request'));

const WorkflowDefinitions = lazy(
  () => import('@/widgets/workflow-definitions'),
);

const WorkflowFlows = lazy(() => import('@/widgets/workflow-flows'));

const WorkflowAssistantDock = lazy(
  () => import('@/widgets/workflow-assistant'),
);

const WorkflowGraphEditor = lazy(
  () => import('@/widgets/workflow-graph-editor'),
);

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
  const [inboxLink, setInboxLink] = useState<{
    hostId: string;
    id: string;
  } | null>(null);
  const [assistantDrawerHost, setAssistantDrawerHost] =
    useState<HTMLDivElement | null>(null);
  const [automationPending, setAutomationPending] = useState<
    Record<string, boolean>
  >({});
  const [automationErrors, setAutomationErrors] = useState<
    Record<string, string>
  >({});
  const runRequests = useRef<Record<string, { id: string; at: string }>>({});
  const [palette, setPalette] = useState<{
    mode: PaletteMode;
    returnFocus: HTMLElement | null;
  } | null>(null);
  const [sessionFilter, setSessionFilter] = useState(readSessionFilter);
  const lastSelection = useRef({ current: '', previous: '' });
  const [terminalPending, setTerminalPending] = useState('');
  const [terminalNames, setTerminalNames] = useState<Record<string, string>>(
    {},
  );
  const [terminalCommand, setTerminalCommand] = useState<{
    session: Session;
    command: string;
  } | null>(null);
  const [terminalCommandError, setTerminalCommandError] = useState('');
  const [transcriptImport, setTranscriptImport] = useState<{
    hostId: string;
    conversation: ConversationIdentity;
  } | null>(null);
  const [historySearch, setHistorySearch] = useState<{
    query: string;
    returnFocus: HTMLElement | null;
  } | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<{
    key: string;
    text: string;
    warning: boolean;
  } | null>(null);
  const [pullRequestHandoff, setPullRequestHandoff] = useState<Session | null>(
    null,
  );
  const [pullRequestTarget, setPullRequestTarget] =
    useState<PullRequestTarget | null>(null);
  const [pullRequestLayout, setPullRequestLayout] =
    useState<PullRequestPanelLayout>('surface');
  const [definitionsRefresh, setDefinitionsRefresh] = useState(0);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [importOffers, setImportOffers] = useState<WorkflowImportOffer[]>([]);
  useEffect(() => {
    const sharing = window.nesvo.sharing;
    const take = () =>
      void sharing.takeImports().then(
        offers => {
          if (offers.length)
            setImportOffers(current => [...current, ...offers]);
        },
        () => undefined,
      );
    take();
    return sharing.onImportAvailable(take);
  }, []);
  const assistantChangesFor = (hostId: string) =>
    store.assistantChanges[hostId] ?? [];
  const assistantRefusalsFor = (hostId: string) =>
    store.assistantRefusals[hostId] ?? [];
  const editorAssistantAdded = useMemo(
    () =>
      workflowsEditor
        ? assistantAddedNames(
            store.assistantChanges[workflowsEditor.hostId] ?? [],
            'step',
            workflowsEditor.directory,
          )
        : [],
    [store.assistantChanges, workflowsEditor],
  );
  const listAssistantAdded = useMemo(
    () =>
      assistantAddedNames(
        store.assistantChanges[workflowsSource.hostId] ?? [],
        'workflow',
        workflowsSource.directory,
      ),
    [store.assistantChanges, workflowsSource],
  );
  const loadAssistantChanges = async (
    hostId: string,
    conversationId: string,
  ) => {
    try {
      const history = await window.nesvo.workflows.assistantChanges(
        hostId,
        conversationId,
      );
      for (const change of history.changes)
        store.recordAssistantChange(hostId, change);
    } catch {
      return;
    }
  };
  const stopAssistantSession = async (hostId: string, sessionId: string) => {
    const session = store.sessions.find(
      item => item.id === sessionId && item.hostId === hostId,
    );
    if (!session?.runId) return;
    await desktopApi(hostId).stopRun({ sessionId, runId: session.runId });
  };
  const undoAssistantChange = async (
    hostId: string,
    change: AssistantChange,
  ) => {
    const result = await window.nesvo.workflows.assistantUndo(hostId, {
      conversationId: change.conversationId,
      changeId: change.changeId,
    });
    if (result.status === 'undone') {
      store.recordAssistantChange(hostId, result.change);
      if (result.change.kind === 'automation') void automations.reload(hostId);
      else setDefinitionsRefresh(version => version + 1);
    }
    return result;
  };
  const assistantAddedAutomations = (hostId: string) =>
    assistantChangesFor(hostId)
      .filter(
        change =>
          change.status === 'applied' &&
          change.kind === 'automation' &&
          change.op === 'create' &&
          change.target.type === 'automation',
      )
      .map(change =>
        change.target.type === 'automation' ? change.target.automationId : '',
      );
  const canOpenAssistantChange =
    (inEditor: boolean) => (change: AssistantChange) =>
      change.op !== 'delete' &&
      (change.kind === 'workflow' ||
        change.kind === 'automation' ||
        (inEditor && change.kind === 'step'));
  const openAssistantChange = (hostId: string, change: AssistantChange) => {
    if (change.target.type === 'automation') {
      const job = automations.jobs.find(
        item =>
          item.hostId === hostId &&
          change.target.type === 'automation' &&
          item.id === change.target.automationId,
      );
      if (job) openAutomations(entityKey(job));
      return;
    }
    if (change.kind !== 'workflow' || change.target.type !== 'definition')
      return;
    const name = change.target.name;
    guardEditor(() => {
      void window.nesvo.workflows
        .listDefinitions(hostId, { directory: change.directory })
        .then(catalog => {
          navigationVersion.current += 1;
          setPanel(null);
          setDiffTarget(null);
          setCreating(false);
          setInbox(false);
          setCostsView(false);
          setAutomation('');
          setWorkflowPage('workflows');
          setPullRequestsView(false);
          setNavigationOpen(false);
          setWorkflowsSource({ hostId, directory: change.directory });
          setWorkflowsEditor({
            hostId,
            directory: change.directory,
            workflowName: catalog.workflows.some(item => item.name === name)
              ? name
              : null,
            catalog,
          });
        })
        .catch(() => undefined);
    });
  };
  const assignWorkflow = async (
    session: Session,
    workflow: Session['workflow'],
  ) => {
    const key = entityKey(session);
    setErrors(previous => ({ ...previous, [key]: '' }));
    try {
      store.merge([
        await desktopApi(session.hostId).assignSessionWorkflow(
          { sessionId: session.id, workflow },
          session.hostId,
        ),
      ]);
    } catch (failure) {
      setErrors(previous => ({
        ...previous,
        [key]: `Could not assign the workflow. ${errorDetail(failure)}`,
      }));
    }
  };
  const openWorkflowEditor = (
    hostId: string,
    directory: string,
    name: string,
  ) => {
    guardEditor(() => {
      void window.nesvo.workflows
        .listDefinitions(hostId, { directory })
        .then(catalog => {
          navigationVersion.current += 1;
          setPanel(null);
          setDiffTarget(null);
          setCreating(false);
          setInbox(false);
          setCostsView(false);
          setAutomation('');
          setWorkflowPage('workflows');
          setPullRequestsView(false);
          setNavigationOpen(false);
          setWorkflowsSource({ hostId, directory });
          setWorkflowsEditor({
            hostId,
            directory,
            workflowName: catalog.workflows.some(item => item.name === name)
              ? name
              : null,
            catalog,
          });
        })
        .catch(() => undefined);
    });
  };
  const runAssignedWorkflow = async (session: Session) => {
    const key = entityKey(session);
    const assigned = session.workflow;
    if (!assigned || !store.hostReady(session.hostId)) return;
    setErrors(previous => ({ ...previous, [key]: '' }));
    try {
      const catalog = await window.nesvo.workflows.listDefinitions(
        session.hostId,
        { directory: session.directory },
      );
      const spec = catalog.specs.find(
        item =>
          item.workflow === assigned.name &&
          item.source.scope === assigned.root,
      );
      if (!spec)
        throw new Error('No task spec is available for this workflow.');
      const gate = resolveGate(
        null,
        session.provider,
        store.providerStates(session.hostId),
      );
      const run = await window.nesvo.workflows.startTask(session.hostId, {
        specPath: spec.source.path,
        workflowName: assigned.name,
        provider: session.provider,
        model: session.model,
        ...(session.effort ? { effort: session.effort } : {}),
        mode: session.provider === 'Claude Code' ? 'read-only' : session.mode,
        directory: session.directory,
        isolation: 'none',
        gateProvider: gate.provider,
        gateModel: gate.model,
      });
      store.mergeWorkflowRuns([run]);
      if (!run.sessionId) return;
      const history = await store.recover(session.hostId);
      const authored = history.find(item => item.id === run.sessionId);
      if (authored) select(entityKey(authored));
    } catch (failure) {
      setErrors(previous => ({
        ...previous,
        [key]: `Could not run the workflow. ${errorDetail(failure)}`,
      }));
    }
  };
  const assistantDock = (
    hostId: string,
    directory: string,
    context: AssistantContext,
    onApplied: () => void,
  ) => (
    <div
      data-slot="editor-dock"
      className="pointer-events-none absolute right-3 bottom-3 z-10 [&>*]:pointer-events-auto"
    >
      <Suspense fallback={null}>
        <WorkflowAssistantDock
          hostId={hostId}
          directory={directory}
          context={context}
          drawerHost={assistantDrawerHost}
          blocked={
            !!editor || !!newWorkflow || (!!automation && automation !== 'list')
          }
          statuses={store.providerStates(hostId)}
          computers={store.computers}
          sessions={store.sessions}
          proposals={store.assistantProposals}
          changes={assistantChangesFor(hostId)}
          refusals={assistantRefusalsFor(hostId)}
          onRefreshProvider={provider =>
            void store.refreshProvider(provider, hostId)
          }
          onApplied={onApplied}
          onOpenSession={sessionId => select(hostKey(sessionId, hostId))}
          onLoadSession={openSession}
          onStop={sessionId => stopAssistantSession(hostId, sessionId)}
          onUndo={change => undoAssistantChange(hostId, change)}
          onOpenChange={change => openAssistantChange(hostId, change)}
          canOpenChange={canOpenAssistantChange(false)}
          onLoadChanges={conversationId =>
            loadAssistantChanges(hostId, conversationId)
          }
        />
      </Suspense>
    </div>
  );
  const refreshAfterAssistant = (hostId: string) => {
    setDefinitionsRefresh(version => version + 1);
    void automations.reload(hostId);
  };
  const createWorkflow = async (draft: NewWorkflowDraft) => {
    const navigation = navigationVersion.current;
    const catalog = await window.nesvo.workflows.listDefinitions(draft.hostId, {
      directory: draft.directory,
    });
    if (navigationVersion.current !== navigation) return;
    setWorkflowsSource({ hostId: draft.hostId, directory: draft.directory });
    setWorkflowsEditor({
      hostId: draft.hostId,
      directory: draft.directory,
      workflowName: null,
      catalog,
      draft: {
        name: draft.name,
        description: draft.description,
        body: draft.body,
        scope: draft.scope,
      },
    });
    setNewWorkflow(null);
  };
  const browsing =
    inbox || costsView || workflowsView || pullRequestsView || !!automation;
  const editorRun = workflowsEditor?.workflowName
    ? store.workflowRuns
        .filter(
          run =>
            run.hostId === workflowsEditor.hostId &&
            run.workflow.name === workflowsEditor.workflowName &&
            (!workflowsEditor.directory ||
              run.projectRoot === workflowsEditor.directory ||
              run.directory === workflowsEditor.directory),
        )
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0]
    : undefined;
  const editorRunOverlay = editorRun
    ? {
        run: editorRun,
        steps: store.workflowSteps.filter(
          step =>
            step.runId === editorRun.id && step.hostId === editorRun.hostId,
        ),
      }
    : undefined;
  const [workflowPending, setWorkflowPending] = useState<
    Record<string, boolean>
  >({});
  const [workflowErrors, setWorkflowErrors] = useState<Record<string, string>>(
    {},
  );
  const workflowRequests = useRef(new Set<string>());
  const isFeatureVisible = useFeatureVisibility();
  const [runningAppsSetting] = useRunningAppsEnabled();
  const runningAppsEnabled =
    runningAppsSetting && isFeatureVisible('running-apps');
  const [sidebar, setSidebar] = useState(() => ({
    open: readSidebarOpen(),
    moving: false,
  }));
  const sidebarOpen = sidebar.open;
  const isMac = document.documentElement.dataset.platform === 'mac';
  const [fullScreen, setFullScreen] = useState(false);
  useEffect(() => {
    if (isMac) return window.nesvo.onFullScreenChanged(setFullScreen);
  }, [isMac]);
  const macWindowed = isMac && !fullScreen;
  const sidebarShown = sidebar.open || sidebar.moving;
  const [sidebarWidth, setSidebarWidth] = useState(readSidebarWidth);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const visibleSidebarWidth = clampSidebarWidth(sidebarWidth, viewportWidth);
  const sidebarToggle = useRef<HTMLButtonElement | null>(null);
  const navigationToggle = useRef<HTMLButtonElement | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const headerActionsTrigger = useRef<HTMLButtonElement>(null);
  const [narrowHeader, setNarrowHeader] = useState(false);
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
  const [accountSettingsHostId, setAccountSettingsHostId] = useState<string>();
  const [settingsPage, setSettingsPage] = useState<SettingsPage | null>(null);
  const [changedSetupHosts, setChangedSetupHosts] = useState<string[]>([]);
  useEffect(
    () =>
      window.nesvo?.subscribe(event => {
        if (
          event.type === 'configuration-changed' &&
          event.change.source.kind === 'system' &&
          event.change.target.area === 'setup-profile' &&
          event.change.status === 'applied'
        )
          setChangedSetupHosts(previous =>
            previous.includes(event.hostId)
              ? previous
              : [...previous, event.hostId],
          );
      }),
    [],
  );
  const [editProfileRouting, setEditProfileRouting] = useState(false);
  const [setupReviewDirectory, setSetupReviewDirectory] = useState<string>();
  const [authoritySettings, setAuthoritySettings] =
    useState<SettingsAuthorityReview | null>(null);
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
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [restartTarget, setRestartTarget] = useState<Session | null>(null);
  const [resumeTarget, setResumeTarget] = useState<{
    session: Session;
    messageId: string;
  } | null>(null);
  const [resumeError, setResumeError] = useState('');
  const [bulkResumeOpen, setBulkResumeOpen] = useState(false);
  const [mergeTarget, setMergeTarget] = useState<Session | null>(null);
  const [forkTarget, setForkTarget] = useState<Session | null>(null);
  const [restartError, setRestartError] = useState('');
  const {
    compactTarget,
    setCompactTarget,
    clearAttempt,
    clearing,
    compactError,
    setCompactError,
  } = useConversationActionState();
  const [finishingWorktree, setFinishingWorktree] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Session | null>(null);
  const [moveTarget, setMoveTarget] = useState<Session | null>(null);
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Session | null>(null);
  const [threadActionPending, setThreadActionPending] = useState(false);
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
  const automations = useScheduledJobs(store.computers);
  const computerAutonomy = useComputerAutonomy(store.computers);
  const inboxRules = useInboxItems(store.computers);
  const inboxGateRules = useInboxGateRules(store.computers);
  const { routeOf } = getInboxRoute({ store, inboxRules });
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
  const jobOf = (
    session: Pick<Session, 'scheduledJobId' | 'hostId' | 'workflowRunId'>,
  ) =>
    session.scheduledJobId
      ? automations.jobs.find(
          job =>
            job.id === session.scheduledJobId && job.hostId === session.hostId,
        )
      : session.workflowRunId
        ? automations.jobs.find(
            job =>
              job.hostId === session.hostId &&
              automations
                .runs(job)
                .runs.some(run => run.workflowRunId === session.workflowRunId),
          )
        : undefined;
  const isAutomationSession = (session: Session) =>
    !!session.scheduledJobId || !!jobOf(session);
  const automationErrorKey = (session: Session) => {
    const job = jobOf(session);
    return job
      ? entityKey(job)
      : hostKey(session.scheduledJobId ?? '', session.hostId);
  };
  const automationLabel = (session: Session) => {
    const name = jobOf(session)?.name;
    return name ? `Automation ${name}` : 'An automation';
  };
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
  const importFolders = [
    ...new Set(
      [
        workflowsSource.hostId === 'local' ? workflowsSource.directory : '',
        ...store.sessions
          .filter(session => session.hostId === 'local')
          .map(
            session => session.worktree?.projectDirectory ?? session.directory,
          ),
      ].filter(Boolean),
    ),
  ].slice(0, 12);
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
  const workflowEditorHost = workflowsEditor?.hostId ?? selectedHostId;
  const workflowAutonomy = useClaudeAutonomy(
    workflowEditorHost,
    Boolean(workflowsEditor) && supportsAutonomy(workflowEditorHost),
  );
  const [workflowFullAccess, setWorkflowFullAccess] = useState<{
    run: WorkflowRun;
    hostId: string;
    provider: Provider;
  } | null>(null);
  const confirmedWorkflow = useRef<string | null>(null);
  const rememberWorkflowConfirmation = (runId: string) => {
    confirmedWorkflow.current = runId;
  };
  const { hostReviews, selectedReviews } = useSelectedReviews({
    selected,
    store,
    selectedHostId,
  });
  const profileCatalog = useProviderProfiles(store.computers);
  const profilesFor = (hostId: string) =>
    profileCatalog.catalogs[hostId]?.profiles ?? [];
  const accountLabel = (session: Session) => {
    const profiles = profilesFor(session.hostId).filter(
      profile => profile.provider === session.provider,
    );
    if (!profiles.length) return undefined;
    return session.profileId
      ? profiles.find(profile => profile.id === session.profileId)?.label
      : 'Default account';
  };
  const selectedAccount = selected ? accountLabel(selected) : undefined;
  const settingsComputer =
    store.computers.find(computer => computer.id === accountSettingsHostId) ??
    store.computers.find(
      computer =>
        computer.id === (creating ? threadSetup.hostId : selectedHostId),
    );
  const settingsHostId = settingsComputer?.id ?? 'local';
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
  const panelBesideSession =
    !!cardSession &&
    !!visiblePanel &&
    (visiblePanel === 'pull-request' || viewportWidth >= 1200);
  const compactSessionHeader = panelBesideSession && narrowHeader;
  const headerIconSize = compactSessionHeader ? 24 : 32;
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const observer = new ResizeObserver(() =>
      setNarrowHeader(header.clientWidth < 640),
    );
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  useWorkspaceLocation({
    store,
    selectedKey,
    inbox,
    automation,
    panel,
    diffReview,
    diffTarget,
  });
  useEffect(() => {
    saveSidebarOpen(sidebarOpen);
  }, [sidebarOpen]);
  useEffect(() => {
    saveSidebarWidth(sidebarWidth);
  }, [sidebarWidth]);
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const setSidebarOpen = useCallback((open: boolean) => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    setSidebar(current =>
      current.open === open ? current : { open, moving: !reducedMotion },
    );
  }, []);
  const settleSidebar = (event: TransitionEvent<HTMLDivElement>) => {
    if (
      event.target === event.currentTarget &&
      event.propertyName === '--sidebar-extent'
    )
      setSidebar(current => ({ ...current, moving: false }));
  };
  const toggleSidebar = useCallback(
    (open: boolean) => {
      setSidebarOpen(open);
      requestAnimationFrame(() => sidebarToggle.current?.focus());
    },
    [setSidebarOpen],
  );
  const openHistorySearch = useCallback((query = '') => {
    const focused = document.activeElement;
    setHistorySearch(
      current =>
        current ?? {
          query: query.slice(0, 200),
          returnFocus: focused instanceof HTMLElement ? focused : null,
        },
    );
  }, []);
  const openPalette = useCallback((mode: PaletteMode) => {
    const focused = document.activeElement;
    setPalette(
      current =>
        current ?? {
          mode,
          returnFocus: focused instanceof HTMLElement ? focused : null,
        },
    );
  }, []);
  useEffect(() => {
    saveSessionFilter(sessionFilter);
  }, [sessionFilter]);
  useEffect(() => {
    const last = lastSelection.current;
    if (!selectedKey || selectedKey === last.current) return;
    lastSelection.current = { current: selectedKey, previous: last.current };
  }, [selectedKey]);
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
  const controlWorkflow = async (
    action: 'stop' | 'resume' | 'confirm',
    stepId = '',
  ) => {
    if (!selectedRun || !store.hostReady(selectedRun.hostId)) return;
    const run = selectedRun;
    const key = entityKey(run);
    if (workflowRequests.current.has(key)) return;
    workflowRequests.current.add(key);
    setWorkflowPending(previous => ({ ...previous, [key]: true }));
    setWorkflowErrors(previous => ({ ...previous, [key]: '' }));
    try {
      store.mergeWorkflowRuns([
        action === 'stop'
          ? await window.nesvo.workflows.stopRun(run.hostId, run.id)
          : action === 'resume'
            ? await window.nesvo.workflows.resumeRun(run.hostId, run.id)
            : await window.nesvo.workflows.skipStep(run.hostId, {
                runId: run.id,
                stepId,
                reason: 'The operator confirmed that the action already ran.',
              }),
      ]);
    } catch (failure) {
      setWorkflowErrors(previous => ({
        ...previous,
        [key]: `Could not ${action === 'stop' ? 'stop the workflow' : action === 'resume' ? 'resume the workflow' : 'record the decision'}. ${errorDetail(failure)}`,
      }));
    } finally {
      workflowRequests.current.delete(key);
      setWorkflowPending(previous => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  };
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
  const runningSessions = store.sessions.filter(
    session => session.status === 'running' || session.status === 'stopping',
  );
  const runningAutomations = runningSessions.filter(isAutomationSession);
  const stopWorkflowRun = async (hostId: string, workflowRunId: string) => {
    try {
      store.mergeWorkflowRuns([
        await window.nesvo.workflows.stopRun(hostId, workflowRunId),
      ]);
      return '';
    } catch (failure) {
      return `Could not stop the workflow. ${errorDetail(failure)}`;
    }
  };
  const stopAutomation = async (session: Session, reportKey = '') => {
    const error =
      !session.scheduledJobId && session.workflowRunId
        ? await stopWorkflowRun(session.hostId, session.workflowRunId)
        : await stop(session);
    if (!error || !isAutomationSession(session)) return;
    setAutomationErrors(previous => ({
      ...previous,
      [automationErrorKey(session)]: error,
    }));
    if (reportKey) setErrors(previous => ({ ...previous, [reportKey]: error }));
  };
  const stopAutomationRun = async (job: ScheduledJob, run: ScheduledJobRun) => {
    if (run.workflowRunId) {
      const error = await stopWorkflowRun(run.hostId, run.workflowRunId);
      if (error)
        setAutomationErrors(previous => ({
          ...previous,
          [entityKey(job)]: error,
        }));
      return;
    }
    const session = store.sessions.find(
      item => item.id === run.sessionId && item.hostId === run.hostId,
    );
    if (session) await stopAutomation(session);
  };
  const automationBusy = (session: Session, reportKey = '') => (
    <>
      {automationLabel(session)} is running ·{' '}
      <Button
        type="button"
        variant="link"
        size="inline"
        disabled={
          session.status !== 'running' || !store.hostReady(session.hostId)
        }
        onClick={() => void stopAutomation(session, reportKey)}
      >
        {session.status === 'stopping' ? 'Stopping…' : 'Stop'}
      </Button>
    </>
  );
  const automationComputers = store.computers.filter(supportsScheduledJobs);
  const automationJob =
    automation && automation !== 'list'
      ? automations.jobs.find(job => entityKey(job) === automation)
      : undefined;
  const automationView = automation
    ? automationJob
      ? 'detail'
      : 'list'
    : null;
  const setAutomationState = (key: string, pending: boolean, error = '') => {
    setAutomationPending(previous => ({ ...previous, [key]: pending }));
    setAutomationErrors(previous => ({ ...previous, [key]: error }));
  };
  const runBlockedReason = (job: ScheduledJob) => {
    const offline = hostOffline(job.hostId);
    if (offline) return offline;
    if (job.redCi)
      return 'Starts when a tracked pull request has failing checks.';
    const running = runningSessions.find(
      session =>
        session.hostId === job.hostId && session.scheduledJobId === job.id,
    );
    return running ? `${automationLabel(running)} is running.` : '';
  };
  const runAutomationNow = async (job: ScheduledJob) => {
    const key = entityKey(job);
    if (automationPending[key] || runBlockedReason(job)) return;
    const prior = runRequests.current[key];
    const settled =
      !prior ||
      automations
        .runs(job)
        .runs.some(
          run => run.trigger === 'manual' && (run.startedAt ?? '') >= prior.at,
        );
    const request = settled
      ? { id: crypto.randomUUID(), at: new Date().toISOString() }
      : prior;
    runRequests.current[key] = request;
    setAutomationState(key, true);
    try {
      automations.mergeRuns([
        await window.nesvo.scheduledJobs.runNow(job.hostId, job.id, request.id),
      ]);
      delete runRequests.current[key];
      setAutomationState(key, false);
    } catch (failure) {
      const detail = errorDetail(failure);
      if (/busy|not found|already in use/i.test(detail))
        delete runRequests.current[key];
      setAutomationState(key, false, `Could not start the run. ${detail}`);
    }
  };
  const decideAutomationStart = async (
    job: ScheduledJob,
    decision: 'start' | 'skip',
  ) => {
    const key = entityKey(job);
    if (!job.pendingStart || automationPending[key] || hostOffline(job.hostId))
      return;
    setAutomationState(key, true);
    try {
      automations.mergeJobs([
        await window.nesvo.scheduledJobs.decideStart(job.hostId, {
          id: job.id,
          pendingId: job.pendingStart.id,
          decision,
        }),
      ]);
      setAutomationState(key, false);
    } catch (failure) {
      setAutomationState(
        key,
        false,
        `Could not ${decision} the automation. ${errorDetail(failure)}`,
      );
      void automations.reload(job.hostId);
    }
  };
  const resolveAutomation = async (
    job: ScheduledJob,
    action: 'approve' | 'acknowledge-notice',
  ) => {
    const key = entityKey(job);
    if (automationPending[key] || hostOffline(job.hostId)) return;
    const input =
      action === 'approve'
        ? job.approval && {
            action,
            id: job.id,
            expectedRevision: job.revision,
            hash: job.approval.hash,
          }
        : job.notice && { action, id: job.id, noticeId: job.notice.id };
    if (!input) return;
    setAutomationState(key, true);
    try {
      automations.mergeJobs([
        await window.nesvo.scheduledJobs.resolve(job.hostId, input),
      ]);
      setAutomationState(key, false);
    } catch (failure) {
      setAutomationState(
        key,
        false,
        `Could not update the automation. ${errorDetail(failure)}`,
      );
      void automations.reload(job.hostId);
    }
  };
  const setAutomationActive = async (job: ScheduledJob, active: boolean) => {
    const key = entityKey(job);
    if (automationPending[key]) return;
    setAutomationState(key, true);
    try {
      automations.mergeJobs([
        await window.nesvo.scheduledJobs.setActive(
          job.hostId,
          job.id,
          active,
          job.revision,
        ),
      ]);
      setAutomationState(key, false);
    } catch (failure) {
      setAutomationState(
        key,
        false,
        `Could not ${active ? 'resume' : 'pause'} the automation. ${errorDetail(failure)}`,
      );
      void automations.reload(job.hostId);
    }
  };
  const deleteAutomation = async (job: ScheduledJob) => {
    const key = entityKey(job);
    setAutomationState(key, true);
    try {
      await window.nesvo.scheduledJobs.delete(job.hostId, job.id, job.revision);
      automations.removeJob(job);
      setAutomationState(key, false);
      openAutomations();
      return true;
    } catch (failure) {
      setAutomationState(
        key,
        false,
        `Could not delete the automation. ${errorDetail(failure)}`,
      );
      return false;
    }
  };
  const defaultAutomationHost =
    automationComputers.find(computer => store.hostReady(computer.id))?.id ??
    'local';
  const openAutomationEditor = (initial: AutomationValues, jobKey = '') =>
    setEditor({ initial, jobKey, navigation: ++navigationVersion.current });
  const createAutomation = () => {
    const states = store.providerStates(defaultAutomationHost);
    openAutomationEditor(
      newAutomationValues(
        defaultAutomationHost,
        'Claude Code',
        states['Claude Code'].status?.models[0]?.id ?? 'default',
      ),
    );
  };
  const editorJob = editor?.jobKey
    ? (automations.jobs.find(job => entityKey(job) === editor.jobKey) ?? null)
    : null;
  const automationNotices = [
    ...store.computers
      .filter(
        computer =>
          computer.status === 'connected' && !supportsScheduledJobs(computer),
      )
      .map(
        computer =>
          `${computer.name} runs an older Nesvo host. Update it to use automations there.`,
      ),
    ...Object.values(automations.hostErrors).filter(Boolean),
  ];
  const latestRun = (job: ScheduledJob): ScheduledJobRun | undefined =>
    automations.runs(job).runs[0];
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
      ).slice(0, DRAFT_LIMIT_CHARACTERS),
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
  const housekeeping = useHousekeeping(store, openCreateInGroup);
  const cleanupAvailable = store.computers.some(computer =>
    housekeeping.supports(computer.id),
  );
  const openCleanup = () => {
    setNavigationOpen(false);
    setCleanupOpen(true);
  };
  const cleanupBusyKeys = useMemo(
    () => new Set([...filterKeys['needs-me'], ...filterKeys.running]),
    [filterKeys],
  );
  const forkSession = async (
    target: Session,
    worktree?: ForkSessionInput['worktree'],
  ) => {
    setThreadActionPending(true);
    try {
      const fork = await desktopApi(target.hostId).forkSession({
        sessionId: target.id,
        ...(worktree ? { worktree } : {}),
      });
      store.merge([fork]);
      select(entityKey(fork));
    } catch (error) {
      const key = entityKey(target);
      setErrors(previous => ({ ...previous, [key]: errorDetail(error) }));
      select(key);
    } finally {
      setThreadActionPending(false);
    }
  };
  const chooseFork = async (target: Session) => {
    const supportsWorktree = store.computers
      .find(computer => computer.id === target.hostId)
      ?.capabilities.includes('session-worktree-tools');
    if (supportsWorktree) {
      setThreadActionPending(true);
      try {
        const git =
          target.worktree ||
          (
            await desktopApi(target.hostId).readGitBranch({
              directory: target.directory,
            })
          ).kind !== 'none';
        if (git) {
          setForkTarget(target);
          return;
        }
      } catch {
        await forkSession(target);
        return;
      } finally {
        setThreadActionPending(false);
      }
    }
    await forkSession(target);
  };
  const restartSession = async (target: Session) => {
    setThreadActionPending(true);
    setRestartError('');
    try {
      const session = await desktopApi(target.hostId).restartSession({
        sessionId: target.id,
        revision: target.revision,
      });
      store.merge([session]);
      const key = entityKey(session);
      setErrors(previous => ({ ...previous, [key]: '' }));
      setModeSelections(previous => ({ ...previous, [key]: null }));
      setModelSelections(previous => ({ ...previous, [key]: null }));
      setRestartTarget(null);
      select(key);
      return true;
    } catch (error) {
      setRestartError(errorDetail(error));
      return false;
    } finally {
      setThreadActionPending(false);
    }
  };
  const resumeSession = async (
    target: Session,
    messageId: string,
    text: string,
    promptSkill?: PromptSkill,
  ) => {
    setThreadActionPending(true);
    setResumeError('');
    try {
      const session = await desktopApi(target.hostId).resumeSession({
        sessionId: target.id,
        messageId,
        revision: target.revision,
        text,
        ...(promptSkill ? { promptSkill } : {}),
      });
      store.merge([session]);
      const key = entityKey(session);
      setErrors(previous => ({ ...previous, [key]: '' }));
      setResumeTarget(null);
      select(key);
      return true;
    } catch (error) {
      setResumeError(errorDetail(error));
      return false;
    } finally {
      setThreadActionPending(false);
    }
  };
  const resumeFromList = async (
    target: Session,
    messageId: string,
    text: string,
    promptSkill?: PromptSkill,
  ) => {
    try {
      const session = await desktopApi(target.hostId).resumeSession({
        sessionId: target.id,
        messageId,
        revision: target.revision,
        text,
        ...(promptSkill ? { promptSkill } : {}),
      });
      store.merge([session]);
      return null;
    } catch (error) {
      return errorDetail(error);
    }
  };
  const bulkResumeCandidates = resumeCandidates({
    sessions: store.sessions.filter(
      session => !session.archivedAt && store.hostReady(session.hostId),
    ),
    supportsResume,
  });
  const latestSession = (target: Session) =>
    store.sessions.find(session => entityKey(session) === entityKey(target)) ??
    target;
  const offersFinishAfterMerge = (session: Session) =>
    supportsMergedCleanup(session.hostId) &&
    store.hostReady(session.hostId) &&
    canFinishAfterMerge(session) &&
    !!session.pullRequest &&
    cachedPullRequest(session.hostId, session.pullRequest)?.state === 'merged';
  const mergedCleanup = {
    candidates: mergedCleanupCandidates(
      store.sessions,
      hostId => supportsMergedCleanup(hostId) && store.hostReady(hostId),
    ),
    read: (session: Session) =>
      desktopApi(session.hostId).readMergedWorktreeCleanup({
        sessionId: session.id,
      }),
    finish: (session: Session) =>
      desktopApi(session.hostId).finishMergedWorktree({
        sessionId: session.id,
        revision: latestSession(session).revision,
      }),
  };
  const openResume = (session: Session) => {
    setResumeError('');
    setResumeTarget({ session, messageId: crypto.randomUUID() });
  };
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
  const sessionConversationActions = (session: Session) =>
    !window.nesvo || managedSession(session)
      ? []
      : conversationActions({
          session,
          canCompact: supportsCompaction(session.hostId),
          canRestart: supportsSessionFork(session.hostId),
          canResume: supportsResume(session.hostId),
          busy: threadActionBusy(session),
          onResume: () => openResume(session),
          onCompact: () => void compactSession(session),
          onCompactWithInstructions: () => {
            setCompactError('');
            setCompactTarget(session);
          },
          onRestart: () => {
            setRestartError('');
            setRestartTarget(session);
          },
        });
  const threadActions = (session: Session): RowAction[] => {
    if (!window.nesvo || managedSession(session)) return [];
    const conversation = sessionConversationActions(session).map(action => ({
      label: action.label,
      icon: action.icon,
      disabled: action.disabled,
      onSelect: action.run,
    }));
    return [
      ...(supportsSessionFork(session.hostId)
        ? [
            {
              label: 'Fork session',
              icon: <GitFork />,
              disabled:
                threadActionBusy(session) || !session.providerInitialized,
              onSelect: () => void chooseFork(session),
            },
          ]
        : []),
      ...conversation,
      ...(offersFinishAfterMerge(session)
        ? [
            {
              label: 'Finish after merge…',
              icon: <GitMerge />,
              disabled: threadActionBusy(session),
              onSelect: () => setMergeTarget(session),
            },
          ]
        : []),
    ];
  };
  const terminalResumeOf = (session: Session) =>
    terminalResume(
      session.provider,
      session.providerSessionId,
      session.directory,
    );
  const canOpenInTerminal = (session: Session) =>
    !!window.nesvo &&
    session.role !== 'worker' &&
    !session.workflowStepId &&
    !session.externalAttachment &&
    !terminalPending &&
    store.hostReady(session.hostId) &&
    session.status !== 'running' &&
    session.status !== 'stopping' &&
    !!terminalResumeOf(session) &&
    !!store.computers
      .find(computer => computer.id === session.hostId)
      ?.capabilities.includes('terminal-handoff');
  const showSessionError = (session: Session, message: string) =>
    setErrors(previous => ({ ...previous, [entityKey(session)]: message }));
  const openInTerminal = async (session: Session) => {
    const resume = terminalResumeOf(session);
    if (!resume) return;
    if (session.hostId !== 'local') {
      setTerminalCommandError('');
      setTerminalCommand({ session, command: resume.commandLine });
      return;
    }
    const key = entityKey(session);
    setTerminalPending(key);
    showSessionError(session, '');
    try {
      const opened = await window.nesvo.openSessionInTerminal(
        { sessionId: session.id },
        session.hostId,
      );
      store.merge([opened.session]);
      setTerminalNames(previous => ({ ...previous, [key]: opened.terminal }));
    } catch (error) {
      showSessionError(
        session,
        `The terminal could not be opened. ${errorDetail(error)}`,
      );
    } finally {
      setTerminalPending('');
    }
  };
  const handOffToTerminal = async () => {
    if (!terminalCommand) return true;
    const { session, command } = terminalCommand;
    setTerminalCommandError('');
    try {
      await navigator.clipboard.writeText(command);
      store.merge([
        await desktopApi(session.hostId).setSessionTerminal({
          sessionId: session.id,
          attached: true,
        }),
      ]);
      return true;
    } catch (error) {
      setTerminalCommandError(errorDetail(error));
      return false;
    }
  };
  const returnFromTerminal = async (session: Session) => {
    const key = entityKey(session);
    setTerminalPending(key);
    showSessionError(session, '');
    try {
      store.merge([
        await desktopApi(session.hostId).setSessionTerminal({
          sessionId: session.id,
          attached: false,
        }),
      ]);
    } catch (error) {
      showSessionError(
        session,
        `The session could not return to Nesvo. ${errorDetail(error)}`,
      );
    } finally {
      setTerminalPending('');
    }
  };
  const terminalAction = (session: Session): RowAction[] =>
    !window.nesvo ||
    session.role === 'worker' ||
    session.workflowStepId ||
    !store.computers
      .find(computer => computer.id === session.hostId)
      ?.capabilities.includes('terminal-handoff')
      ? []
      : [
          {
            label:
              session.hostId === 'local'
                ? 'Open in terminal'
                : 'Open in terminal…',
            icon: <SquareTerminal />,
            disabled: !canOpenInTerminal(session),
            onSelect: () => void openInTerminal(session),
          },
        ];
  const exportAction = (session: Session): RowAction => ({
    label: 'Export as Markdown…',
    icon: <FileDown />,
    disabled: !window.nesvo,
    onSelect: () =>
      void window.nesvo
        .saveTextFile({
          defaultName: sessionMarkdownFileName(session),
          content: sessionMarkdown(session),
        })
        .catch((error: unknown) =>
          setErrors(previous => ({
            ...previous,
            [entityKey(session)]:
              `The session could not be exported. ${errorDetail(error)}`,
          })),
        ),
  });
  const supportsDelete = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('session-delete');
  const deleteAction = (session: Session): RowAction | null =>
    window.nesvo &&
    supportsDelete(session.hostId) &&
    isGroupableSession(session) &&
    !session.workflowRunId
      ? {
          label: 'Delete…',
          icon: <Trash2 />,
          destructive: true,
          disabled:
            !store.hostReady(session.hostId) ||
            session.status === 'running' ||
            session.status === 'stopping',
          onSelect: () => setDeleteTarget(session),
        }
      : null;
  const headerThreadActions =
    !browsing && !creating && selected
      ? [
          ...threadActions(selected),
          {
            label: selected.reviewEveryResult
              ? 'Stop reviewing every result'
              : 'Review every result',
            icon: <ListChecks />,
            disabled:
              !store.hostReady(selectedHostId) ||
              selected.status === 'running' ||
              selected.status === 'stopping',
            onSelect: () =>
              void desktopApi(selectedHostId)
                .assignSessionWorkflow({
                  sessionId: selected.id,
                  reviewEveryResult: !selected.reviewEveryResult,
                })
                .then(session => store.merge([session]))
                .catch(error =>
                  setErrors(previous => ({
                    ...previous,
                    [selectedKey]: errorDetail(error),
                  })),
                ),
          },
          ...terminalAction(selected),
          exportAction(selected),
        ]
      : [];
  const finishWorktreeAvailable =
    !browsing &&
    !creating &&
    !!selected?.worktree &&
    !selected.worktree.workerTargetBranch &&
    !!window.nesvo;
  const headerOwnActions: RowAction[] = [
    ...headerThreadActions,
    ...(finishWorktreeAvailable
      ? [
          ...(headerThreadActions.length ? ['separator' as const] : []),
          {
            label: 'Finish worktree…',
            icon: <FolderCheck />,
            onSelect: () => setFinishingWorktree(true),
          },
        ]
      : []),
  ];
  const headerDelete =
    !browsing && !creating && selected ? deleteAction(selected) : null;
  const headerActions: RowAction[] = headerDelete
    ? [
        ...headerOwnActions,
        ...(headerOwnActions.length ? ['separator' as const] : []),
        headerDelete,
      ]
    : headerOwnActions;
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
  const forkSource = !browsing && !creating ? selected?.forkOf : null;
  const runningApps = useRunningApps(
    store.computers,
    store.sessions,
    runningAppsEnabled &&
      ((sidebarOpen && viewportWidth >= 768) || navigationOpen),
    runningAppsEnabled && !browsing && !creating ? (selected ?? null) : null,
  );
  const { checkMessageFile, selectedApps, portOwner } = useMessageFileLinks({
    selected,
    store,
    selectedHostId,
    runningApps,
    hostSessions,
  });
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
  const sessionOrder = () => {
    const visible = sidebarSessionKeys();
    if (visible.length > 0) return visible;
    return store.sessions
      .filter(
        session =>
          !session.archivedAt &&
          !session.scheduledJobId &&
          (sessionFilter === 'all' ||
            filterKeys[sessionFilter].has(entityKey(session))),
      )
      .map(entityKey);
  };
  const goToSession = (key: string) => {
    const followFocus = isSidebarSessionFocused();
    select(key);
    if (followFocus)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => focusSidebarSession(key)),
      );
  };
  const stepSession = (direction: 1 | -1) => {
    const order = sessionOrder();
    const index = order.indexOf(selectedKey);
    const next =
      index === -1
        ? order[direction === 1 ? 0 : order.length - 1]
        : order[index + direction];
    if (next) goToSession(next);
  };
  const nextNeedsMe = () => {
    const needs = filterKeys['needs-me'];
    const visible = sidebarSessionKeys();
    const order = [
      ...visible,
      ...store.sessions.map(entityKey).filter(key => !visible.includes(key)),
    ].filter(key => needs.has(key));
    const next = order[(order.indexOf(selectedKey) + 1) % order.length];
    if (next && (next !== selectedKey || browsing || creating))
      goToSession(next);
  };
  const lastSession = () => {
    const key = lastSelection.current.previous;
    if (key && store.sessions.some(session => entityKey(session) === key))
      goToSession(key);
  };
  const isWide = () => window.matchMedia('(min-width: 768px)').matches;
  const jumpToSection = (index: number) => {
    const jump = () => {
      const target = sidebarSection(index);
      const key = target?.sessionKey;
      if (!key) {
        target?.heading?.focus();
        return;
      }
      select(key);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => focusSidebarSession(key)),
      );
    };
    if (readSidebarOpen() || !isWide()) {
      jump();
      return;
    }
    setSidebarOpen(true);
    requestAnimationFrame(() => requestAnimationFrame(jump));
  };
  const sessionPanels = !browsing && !creating && !!selected;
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
  const toggleHeaderPanel = (
    kind: 'terminal' | 'context',
    trigger: HTMLElement | null,
  ) => {
    if (panel === kind) {
      closeDiff();
      return;
    }
    diffTrigger.current = trigger;
    setPanel(kind);
  };
  const headerMenuActions: RowAction[] = compactSessionHeader
    ? [
        ...(!cardRun
          ? [
              {
                label: 'Session details',
                icon: <Gauge />,
                onSelect: () => {
                  const trigger = headerActionsTrigger.current;
                  if (trigger) toggleCard(trigger);
                },
              },
            ]
          : []),
        {
          label: 'Open skills',
          icon: <BookOpen />,
          onSelect: () => {
            openSkills();
            diffTrigger.current = headerActionsTrigger.current;
          },
        },
        ...(supportsSessionChanges(selectedHostId)
          ? [
              {
                label: 'Open changes',
                icon: <GitCompareArrows />,
                onSelect: () => {
                  openChanges();
                  diffTrigger.current = headerActionsTrigger.current;
                },
              },
            ]
          : []),
        ...(selected?.provider === 'Claude Code' &&
        isFeatureVisible('session-terminal')
          ? [
              {
                label: 'Open Claude terminal',
                icon: <SquareTerminal />,
                onSelect: () =>
                  toggleHeaderPanel('terminal', headerActionsTrigger.current),
              },
            ]
          : []),
        {
          label: 'Open context',
          icon: <PanelRight />,
          onSelect: () =>
            toggleHeaderPanel('context', headerActionsTrigger.current),
        },
        ...(headerActions.length ? ['separator' as const] : []),
        ...headerActions,
      ]
    : headerActions;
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
  const readBranch = window.nesvo
    ? (hostId: string, directory: string) =>
        desktopApi(hostId).readGitBranch({ directory })
    : undefined;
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
  const setupComputer = store.computers.find(
    computer => computer.id === breadcrumbHostId,
  );
  const setupDrift = useSetupDrift(
    setupComputer,
    settingsPage !== 'your-setup',
  );
  const setupChangedHere =
    changedSetupHosts.includes(breadcrumbHostId) || setupDrift.count > 0;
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
  const sidebarToggleButton = (
    <IconButton
      ref={sidebarToggle}
      size={macWindowed && sidebarOpen ? 28 : 32}
      className={cn(
        'no-drag-region',
        macWindowed && !sidebarOpen && 'hidden md:inline-flex',
      )}
      label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
      shortcut={shortcutKeys('toggleSidebar')}
      aria-pressed={sidebarOpen}
      tone="sidebar"
      tooltipSide={macWindowed && sidebarOpen ? 'bottom' : 'right'}
      onClick={() => toggleSidebar(!sidebarOpen)}
    >
      <PanelLeft />
    </IconButton>
  );
  const workspace = (
    <div
      data-mac-windowed={macWindowed || undefined}
      className={cn(
        'relative flex h-dvh min-h-0 overflow-hidden bg-background',
        sidebar.moving &&
          '[transition-property:--sidebar-extent] duration-slow ease-out',
      )}
      onTransitionEnd={settleSidebar}
      style={
        {
          '--sidebar-extent': sidebarOpen ? `${visibleSidebarWidth}px` : '0px',
        } as CSSProperties
      }
    >
      {palette && (
        <CommandPalette
          initialMode={palette.mode}
          returnFocus={palette.returnFocus}
          commands={visibleCommands(paletteCommands(), isFeatureVisible)}
          sessions={paletteSessions(
            store.sessions,
            store.computers,
            store.groups,
            filterKeys,
          )}
          sessionActions={key =>
            visibleCommands(paletteSessionActions(key), isFeatureVisible)
          }
          onOpenSession={goToSession}
          onClose={() => setPalette(null)}
        />
      )}
      {forkTarget && (
        <ForkWorktreeDialog
          key={entityKey(forkTarget)}
          title={forkTarget.title}
          onFork={worktree => forkSession(forkTarget, worktree)}
          onClose={() => setForkTarget(null)}
        />
      )}
      {resumeTarget && (
        <ResumeSessionDialog
          key={`${entityKey(resumeTarget.session)}/${resumeTarget.messageId}`}
          session={resumeTarget.session}
          error={resumeError}
          onResume={(text, skill) =>
            resumeSession(
              store.sessions.find(
                session =>
                  entityKey(session) === entityKey(resumeTarget.session),
              ) ?? resumeTarget.session,
              resumeTarget.messageId,
              text,
              skill,
            )
          }
          onRestart={() => {
            const target = resumeTarget.session;
            setResumeTarget(null);
            setRestartError('');
            setRestartTarget(target);
          }}
          onClose={() => setResumeTarget(null)}
        />
      )}
      <ConfirmDialog
        open={!!restartTarget}
        onOpenChange={open => {
          if (!open) setRestartTarget(null);
        }}
        title="Restart session?"
        description={`Your next message in “${restartTarget?.title ?? ''}” starts a fresh ${restartTarget?.provider ?? 'provider'} conversation without the earlier context. The history, folder and permission mode stay in this session.`}
        confirmLabel="Restart session"
        pendingLabel="Restarting…"
        tone="default"
        onConfirm={() => (restartTarget ? restartSession(restartTarget) : true)}
      >
        {restartError && (
          <StatusMessage tone="error">{restartError}</StatusMessage>
        )}
      </ConfirmDialog>
      <TerminalCommandDialog
        open={!!terminalCommand}
        onOpenChange={open => {
          if (!open) setTerminalCommand(null);
        }}
        computerName={
          store.computers.find(
            computer => computer.id === terminalCommand?.session.hostId,
          )?.name ?? 'that computer'
        }
        command={terminalCommand?.command ?? ''}
        error={terminalCommandError}
        onConfirm={handOffToTerminal}
      />
      <RenameSessionDialog
        session={renameTarget}
        onClose={() => setRenameTarget(null)}
        onRename={housekeeping.renameSession}
      />
      <MoveToGroupDialog
        key={moveTarget ? entityKey(moveTarget) : 'closed'}
        open={!!moveTarget}
        onOpenChange={open => {
          if (!open) setMoveTarget(null);
        }}
        title={`Move “${moveTarget?.title ?? ''}” to`}
        groups={moveTarget ? store.groups(moveTarget.hostId) : []}
        currentId={moveTarget?.groupId ?? null}
        rootLabel="Ungrouped"
        isAllowed={() => true}
        onMove={groupId => {
          if (moveTarget) void housekeeping.moveSession(moveTarget, groupId, 0);
        }}
        onCreate={name => {
          const target = moveTarget;
          if (!target) return;
          void housekeeping
            .createGroup(target.hostId, null, name)
            .then(groupId => {
              if (groupId) void housekeeping.moveSession(target, groupId, 0);
            });
        }}
      />
      <ResumeSessionsDialog
        open={bulkResumeOpen}
        onOpenChange={setBulkResumeOpen}
        candidates={bulkResumeCandidates}
        computers={store.computers}
        resume={resumeFromList}
      />
      <SessionCleanup
        open={cleanupOpen}
        onOpenChange={setCleanupOpen}
        sessions={store.sessions}
        computers={store.computers}
        busyKeys={cleanupBusyKeys}
        isEligibleHost={hostId =>
          housekeeping.supports(hostId) && store.hostReady(hostId)
        }
        setArchived={housekeeping.setArchived}
        merged={mergedCleanup.candidates.length > 0 ? mergedCleanup : undefined}
      />
      {mergeTarget && (
        <FinishAfterMergeDialog
          key={entityKey(mergeTarget)}
          session={latestSession(mergeTarget)}
          api={desktopApi(mergeTarget.hostId)}
          onClose={() => setMergeTarget(null)}
        />
      )}
      {window.nesvo && (
        <SessionDeletion
          target={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          api={desktopApi}
          onDeleted={deletion =>
            store.remove(deletion.hostId, deletion.sessionIds)
          }
          onRestored={session => store.merge([session])}
        />
      )}
      {compactTarget && (
        <CompactInstructionsDialog
          key={entityKey(compactTarget)}
          title={compactTarget.title}
          error={compactError}
          onCompact={instructions =>
            compactSession(compactTarget, instructions)
          }
          onClose={() => setCompactTarget(null)}
        />
      )}
      {historySearch && (
        <HistorySearchDialog
          computers={store.computers}
          initialQuery={historySearch.query}
          returnFocus={historySearch.returnFocus}
          onClose={() => setHistorySearch(null)}
          onOpenResult={(hostId, result) => {
            setHistorySearch(null);
            guardEditor(() => {
              selectNow(hostKey(result.sessionId, hostId));
              if (result.messageId) setMessageTarget({ id: result.messageId });
            });
          }}
          onOpenTranscript={(hostId, { provider, providerSessionId }) => {
            setHistorySearch(null);
            setTranscriptImport({
              hostId,
              conversation: { provider, providerSessionId },
            });
          }}
        />
      )}
      {transcriptImport && (
        <ImportConversation
          key={[
            transcriptImport.hostId,
            transcriptImport.conversation.provider,
            transcriptImport.conversation.providerSessionId,
          ].join(':')}
          open
          onOpenChange={open => {
            if (!open) setTranscriptImport(null);
          }}
          computer={store.computers.find(
            computer => computer.id === transcriptImport.hostId,
          )}
          profiles={profilesFor(transcriptImport.hostId)}
          api={desktopApi(transcriptImport.hostId)}
          initialSelection={transcriptImport.conversation}
          onAdopted={session => {
            store.merge([session]);
            guardEditor(() => select(entityKey(session)));
          }}
        />
      )}
      <div className="hidden h-full shrink-0 md:flex">
        <NavigationRail
          sidebarOpen={sidebarOpen}
          sidebarToggle={macWindowed ? undefined : sidebarToggleButton}
          dragTopBar={!macWindowed || sidebarOpen}
          pendingActions={sidebarProps.pendingActions}
          inbox={sidebarProps.inbox}
          workflows={sidebarProps.workflows}
          automations={sidebarProps.automations}
          automationsAvailable={sidebarProps.automationsAvailable}
          hostName={sidebarProps.hostName}
          multipleComputers={store.computers.length > 1}
          onCreate={sidebarProps.onCreate}
          onInbox={sidebarProps.onInbox}
          onWorkflows={sidebarProps.onWorkflows}
          onAutomations={sidebarProps.onAutomations}
          pullRequests={sidebarProps.pullRequests}
          onPullRequests={sidebarProps.onPullRequests}
          costs={costsView}
          onCosts={window.nesvo ? openCosts : undefined}
          onSettings={sidebarProps.onSettings}
          onComputers={sidebarProps.onComputers}
          autonomy={
            <AutonomyIndicator
              view={computerAutonomy.view(selectedHostId)}
              computerName={sidebarProps.hostName}
              onOpen={() => {
                setAccountSettingsHostId(selectedHostId);
                setSettingsPage('autonomy');
              }}
            />
          }
          usage={
            <ProviderUsage
              key={`${selectedHostId}/rail`}
              layout="column"
              popoverSide="top"
              {...usageProps}
            />
          }
        />
      </div>
      <aside
        aria-label="Sidebar"
        data-state={sidebarOpen ? 'expanded' : 'collapsed'}
        className={cn(
          'relative hidden w-(--sidebar-extent) shrink-0 bg-sidebar',
          sidebarShown && 'md:block',
        )}
      >
        {sidebarShown && (
          <>
            <div className="h-full overflow-hidden" inert={!sidebarOpen}>
              <div
                className="h-full"
                style={{ width: visibleSidebarWidth - 1 }}
              >
                <SessionSidebar
                  {...sidebarProps}
                  header={
                    macWindowed &&
                    sidebarOpen && (
                      <>
                        <BrandWordmark className="select-none" />
                        {sidebarToggleButton}
                      </>
                    )
                  }
                  navigation="rail"
                  readBranch={readBranch}
                />
              </div>
            </div>
            <Separator
              orientation="vertical"
              className="absolute inset-y-0 right-0 bg-sidebar-border"
            />
            {sidebarOpen && (
              <SidebarResizer
                width={visibleSidebarWidth}
                onResize={width =>
                  setSidebarWidth(clampSidebarWidth(width, viewportWidth))
                }
              />
            )}
          </>
        )}
      </aside>
      {!macWindowed && (
        <div className="pointer-events-none absolute top-0 left-(--rail-width) hidden h-(--shell-topbar-height) items-center pl-(--shell-brand-start) select-none md:flex">
          <BrandWordmark />
        </div>
      )}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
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
          <Dialog open={navigationOpen} onOpenChange={setNavigationOpen}>
            <DialogTrigger asChild>
              <IconButton
                ref={navigationToggle}
                size={32}
                className="md:hidden"
                label="Open sessions"
              >
                <Menu />
              </IconButton>
            </DialogTrigger>
            <DialogContent placement="left">
              <DialogTitle visuallyHidden>Navigation</DialogTitle>
              <DialogDescription visuallyHidden>
                Sessions and inbox.
              </DialogDescription>
              <SessionSidebar
                {...sidebarProps}
                footerStart={<UpdateRailItem />}
              />
            </DialogContent>
          </Dialog>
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
                      <ProjectChip
                        label={directoryLabel(breadcrumbDirectory)}
                      />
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
                      panelBesideSession
                        ? 'min-w-[min(10rem,100%)]'
                        : 'min-w-12',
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
                        selectNow(
                          hostKey(forkSource.sessionId, selected.hostId),
                        );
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
                    unavailableReason={pullRequestBlockedReason(
                      selected.hostId,
                    )}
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
            (selectedHostId !== 'local' ||
              !store.hostReady(selectedHostId)) && (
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
                  !!selectedComputer?.capabilities.includes(
                    'coordinator-workers',
                  )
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
                !!selectedComputer?.capabilities.includes(
                  'session-worktree-tools',
                )
              }
              api={desktopApi(selectedHostId)}
              blockedReason={
                !store.hostReady(selectedHostId)
                  ? 'Connect this computer to finish the worktree.'
                  : !selectedComputer?.capabilities.includes(
                        'session-worktrees',
                      )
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
            <RowActionsMenu
              headerSize={headerIconSize}
              label="Session actions"
              actions={headerMenuActions}
              triggerRef={headerActionsTrigger}
            />
          )}
          {cardRun ? (
            <WorkflowStatus
              run={cardRun}
              open={cardOpen}
              onToggle={toggleCard}
            />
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
                sessionTarget.startsWith('review-')
                  ? sessionTarget.slice(7)
                  : ''
              }
              onSession={select}
              onOpenDiff={(reviewId, path) => {
                openDiff(reviewId, path);
                diffTrigger.current = resultsTrigger.current;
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
              onClick={event =>
                toggleHeaderPanel('context', event.currentTarget)
              }
            >
              <PanelRight />
            </IconButton>
          )}
        </header>
        {store.error && (
          <PanelStrip className="flex max-h-32 flex-wrap items-center gap-3 overflow-y-auto px-5 py-2.5">
            <StatusMessage tone="error">{store.error}</StatusMessage>
            <Button variant="ghost" onClick={() => window.location.reload()}>
              Reload window
            </Button>
          </PanelStrip>
        )}
        {providerIssue && selected && (
          <div className="flex shrink-0 items-center justify-between gap-3 px-5 py-2">
            <StatusMessage tone={providerIssue.error ? 'error' : 'warning'}>
              {providerIssue.error ||
                providerStatusLabel(selected.provider, providerIssue)}
            </StatusMessage>
            <Button
              size="xs"
              variant="quiet"

              onClick={() => setSettingsPage('general')}
            >
              View status
            </Button>
          </div>
        )}
        {setupChangedHere && isFeatureVisible('agent-configuration') && (
          <PanelStrip className="flex flex-wrap items-center gap-3 px-5">
            <StatusMessage>
              Setup changed on {setupComputer?.name ?? 'this computer'}.
              {setupDrift.count > 0 &&
                ` ${setupDrift.count} ${setupDrift.count === 1 ? 'finding' : 'findings'} changed.`}
            </StatusMessage>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setupDrift.markViewed();
                setChangedSetupHosts(previous =>
                  previous.filter(hostId => hostId !== breadcrumbHostId),
                );
                setAccountSettingsHostId(breadcrumbHostId);
                setSettingsPage('your-setup');
              }}
            >
              Review setup changes
            </Button>
          </PanelStrip>
        )}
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
            <Suspense
              fallback={
                <StatusMessage tone="loading" layout="padded">
                  Loading the graph editor…
                </StatusMessage>
              }
            >
              <WorkflowGraphEditor
                key={`${workflowsEditor.hostId}:${workflowsEditor.directory}:${workflowsEditor.workflowName ?? ''}`}
                hostId={workflowsEditor.hostId}
                directory={workflowsEditor.directory}
                workflowName={workflowsEditor.workflowName}
                catalog={workflowsEditor.catalog}
                draft={workflowsEditor.draft}
                api={window.nesvo.workflows}
                scheduledJobsApi={window.nesvo.scheduledJobs}
                computers={store.computers}
                statuses={store.providerStates(workflowsEditor.hostId)}
                runPermissions={{
                  fullAccessEnabled:
                    workflowAutonomy.data?.fullAccessEnabled === true,
                  currentSession:
                    selected?.hostId === workflowsEditor.hostId &&
                    selected.directory === workflowsEditor.directory
                      ? selected
                      : undefined,
                }}
                onClose={() => setWorkflowsEditor(null)}
                onDirtyChange={setEditorDirty}
                onRefreshProvider={provider =>
                  void store.refreshProvider(provider, workflowsEditor.hostId)
                }
                onShare={workflowName =>
                  setShareTarget({
                    hostId: workflowsEditor.hostId,
                    directory: workflowsEditor.directory,
                    workflowName,
                  })
                }
                onRun={async input => {
                  const run = await window.nesvo.workflows.startTask(
                    workflowsEditor.hostId,
                    input,
                  );
                  store.mergeWorkflowRuns([run]);
                  if (run.awaitingFullAccess)
                    setWorkflowFullAccess({
                      run,
                      hostId: workflowsEditor.hostId,
                      provider: input.provider,
                    });
                }}
                runOverlay={editorRunOverlay}
                onInbox={openInbox}
                onSession={select}
                assistantAdded={editorAssistantAdded}
                dock={context => (
                  <Suspense fallback={null}>
                    <WorkflowAssistantDock
                      drawerHost={context.drawerHost}
                      open={context.open}
                      onDrawerOpenChange={context.onDrawerOpenChange}
                      hostId={workflowsEditor.hostId}
                      directory={workflowsEditor.directory}
                      context={{
                        view: 'editor',
                        workflowName: context.workflowName,
                        document: context.document,
                        selection: context.selection,
                        humanGate: context.humanGate,
                      }}
                      statuses={store.providerStates(workflowsEditor.hostId)}
                      computers={store.computers}
                      sessions={store.sessions}
                      proposals={store.assistantProposals}
                      changes={assistantChangesFor(workflowsEditor.hostId)}
                      refusals={assistantRefusalsFor(workflowsEditor.hostId)}
                      onRefreshProvider={provider =>
                        void store.refreshProvider(
                          provider,
                          workflowsEditor.hostId,
                        )
                      }
                      onApplied={() => {
                        context.onApplied();
                        void automations.reload(workflowsEditor.hostId);
                      }}
                      onLoadSession={openSession}
                      onOpenSession={sessionId =>
                        select(hostKey(sessionId, workflowsEditor.hostId))
                      }
                      onStop={sessionId =>
                        stopAssistantSession(workflowsEditor.hostId, sessionId)
                      }
                      onUndo={async change => {
                        const result = await undoAssistantChange(
                          workflowsEditor.hostId,
                          change,
                        );
                        if (result.status === 'undone') context.onApplied();
                        return result;
                      }}
                      canOpenChange={canOpenAssistantChange(true)}
                      onLoadChanges={conversationId =>
                        loadAssistantChanges(
                          workflowsEditor.hostId,
                          conversationId,
                        )
                      }
                      onOpenChange={change => {
                        if (
                          change.kind === 'step' &&
                          change.target.type === 'definition'
                        )
                          context.onFocusStep(change.target.name);
                        else
                          openAssistantChange(workflowsEditor.hostId, change);
                      }}
                    />
                  </Suspense>
                )}
              />
            </Suspense>
          ) : workflowPage === 'flows' ? (
            <Suspense
              fallback={
                <StatusMessage tone="loading" layout="padded">
                  Loading flows…
                </StatusMessage>
              }
            >
              <WorkflowFlows
                computers={store.computers}
                sessions={store.sessions}
                runs={store.workflowRuns}
                steps={store.workflowSteps}
                wakeStates={flowWake}
                reviews={store.reviews}
                inboxItems={inboxRules.items}
                routeOf={routeOf}
                onSession={session => select(entityKey(session))}
                onDecisionSession={key => select(key)}
                onInbox={target => {
                  setInboxLink(target);
                  openInboxNow();
                }}
              />
            </Suspense>
          ) : workflowsView ? (
            <Suspense
              fallback={
                <StatusMessage tone="loading" layout="padded">
                  Loading workflows…
                </StatusMessage>
              }
            >
              <div
                ref={setAssistantDrawerHost}
                className="relative flex min-h-0 min-w-0 flex-1 overflow-x-clip"
              >
                <WorkflowDefinitions
                  computers={store.computers}
                  hostId={workflowsSource.hostId}
                  directory={workflowsSource.directory}
                  api={window.nesvo.workflows}
                  refreshToken={definitionsRefresh}
                  highlighted={listAssistantAdded}
                  onSourceChange={setWorkflowsSource}
                  onFlows={() => setWorkflowPage('flows')}
                  onEdit={target => {
                    setNewWorkflow(null);
                    setWorkflowsSource({
                      hostId: target.hostId,
                      directory: target.directory,
                    });
                    setWorkflowsEditor(target);
                  }}
                  onCreate={setNewWorkflow}
                  onShare={setShareTarget}
                />
                {assistantDock(
                  workflowsSource.hostId,
                  workflowsSource.directory,
                  {
                    view: 'workflows',
                    workflowName: null,
                    document: null,
                    selection: [],
                  },
                  () => refreshAfterAssistant(workflowsSource.hostId),
                )}
              </div>
            </Suspense>
          ) : pullRequestsView ? (
            <div className="flex min-h-0 min-w-0 flex-1">
              <PullRequestsView
                key={
                  pullRequestHandoff
                    ? entityKey(pullRequestHandoff)
                    : 'pull-requests'
                }
                computers={store.computers}
                hostId={
                  pullRequestHandoff?.hostId ?? selected?.hostId ?? 'local'
                }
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
          ) : costsView ? (
            <CostsView
              api={window.nesvo}
              computers={store.computers}
              sessions={store.sessions}
              initialHostId={selectedHostId}
              showBudgets={showBudgets}
              groupsByHost={store.groupLists}
              onSession={select}
            />
          ) : inbox ? (
            <ReviewInbox
              {...reviewDecisionProps}
              gateRules={inboxGateRules}
              linkedItem={inboxLink}
              ruleItems={inboxRules.items}
              rulePending={inboxRules.pending}
              ruleErrors={inboxRules.errors}
              onRuleDecision={inboxRules.decide}
              onRuleOpenChanges={openRuleChanges}
              onRuleOpenPullRequest={openRulePullRequest}
              routeOf={routeOf}
              automatic={(history, showHistory) => (
                <AutonomyInbox
                  controller={computerAutonomy}
                  computers={store.computers}
                  sessions={store.sessions}
                  history={history}
                  onHistory={showHistory}
                  onSession={(hostId, sessionId) =>
                    select(hostKey(sessionId, hostId))
                  }
                />
              )}
              reviews={store.reviews}
              workflowRuns={store.workflowRuns}
              workflowSteps={store.workflowSteps}
              automations={automations.jobs}
              automationPending={automationPending}
              automationErrors={automationErrors}
              onAutomation={job => openAutomations(entityKey(job))}
              onAutomationDecision={(job, decision) =>
                void decideAutomationStart(job, decision)
              }
              onAutomationResolve={(job, action) =>
                void resolveAutomation(job, action)
              }
              sessions={store.sessions}
              loading={store.reviewsLoading}
              error={store.reviewsError}
              operationEnabled={!store.loading && !store.error}
              computers={store.computers}
              isOperationEnabled={session => store.hostReady(session.hostId)}
              operationErrors={errors}
              approvalPending={approvalPending}
              delegationPending={delegationPending}
              parentPending={parentPending}
              onContinueCoordinator={continueCoordinator}
              onDiff={openInboxDiff}
              onReply={replyToQuestion}
              stages={stages}
              onParent={(input, hostId) =>
                void decideSessionParent(input, hostId)
              }
              onApproval={respondApproval}
              onDelegation={(input, hostId) =>
                void decideDelegation(input, hostId)
              }
              onSession={select}
              onRefresh={store.reload}
              originLabel={review => {
                const session = store.sessions.find(
                  item =>
                    item.id === review.sessionId &&
                    item.hostId === review.hostId,
                );
                const name = session && jobOf(session)?.name;
                if (session && isAgentReviewSession(session))
                  return `Agent review · #${session.pullRequest?.number}`;
                return session && isAutomationSession(session)
                  ? name
                    ? `Automation · ${name}`
                    : 'Automation'
                  : '';
              }}
              lessons={
                <LessonInbox
                  computers={store.computers}
                  sessions={store.sessions}
                  api={window.nesvo}
                  onSession={select}
                />
              }
              notice={runningAutomations.map(session => (
                <div key={entityKey(session)} className="mb-3 space-y-1 px-2">
                  <StatusMessage>{automationBusy(session)}</StatusMessage>
                  {automationErrors[automationErrorKey(session)] && (
                    <StatusMessage tone="error">
                      {automationErrors[automationErrorKey(session)]}
                    </StatusMessage>
                  )}
                </div>
              ))}
            />
          ) : automationView ? (
            <div
              ref={setAssistantDrawerHost}
              className="relative flex min-h-0 min-w-0 flex-1 overflow-x-clip"
            >
              <AutomationList
                jobs={automations.jobs}
                computers={store.computers}
                latestRun={latestRun}
                loading={automations.loading}
                notices={automationNotices}
                pending={automationPending}
                errors={automationErrors}
                createBlockedReason={
                  automationComputers.some(computer =>
                    store.hostReady(computer.id),
                  )
                    ? ''
                    : 'Connect a computer that supports automations.'
                }
                runBlockedReason={runBlockedReason}
                onCreate={createAutomation}
                onOpen={job => openAutomations(entityKey(job))}
                onRunNow={job => void runAutomationNow(job)}
                onSetActive={(job, active) =>
                  void setAutomationActive(job, active)
                }
                highlighted={assistantAddedAutomations(workflowsSource.hostId)}
              />
              {assistantDock(
                workflowsSource.hostId,
                workflowsSource.directory,
                {
                  view: 'automations',
                  workflowName: null,
                  document: null,
                  selection: [],
                },
                () => refreshAfterAssistant(workflowsSource.hostId),
              )}
            </div>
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
      {automationView === 'detail' && automationJob && !editor && (
        <AutomationDetail
          key={automation}
          job={automationJob}
          onClose={() => openAutomations()}
          computer={store.computers.find(
            computer => computer.id === automationJob.hostId,
          )}
          runs={automations.runs(automationJob).runs}
          runsLoading={automations.runs(automationJob).loading}
          runsError={automations.runs(automationJob).error}
          hasMoreRuns={!!automations.runs(automationJob).nextCursor}
          reviews={store.reviews}
          pending={!!automationPending[automation]}
          error={automationErrors[automation] ?? ''}
          runBlockedReason={runBlockedReason(automationJob)}
          editBlockedReason={hostOffline(automationJob.hostId)}
          onRunNow={() => void runAutomationNow(automationJob)}
          onInbox={openInbox}
          onSetActive={active =>
            void setAutomationActive(automationJob, active)
          }
          onEdit={() => {
            if (automationJob.profileOwnership) {
              setAccountSettingsHostId(automationJob.hostId);
              setSettingsPage('your-setup');
            } else {
              openAutomationEditor(
                automationValues(automationJob),
                entityKey(automationJob),
              );
            }
          }}
          onDuplicate={() =>
            openAutomationEditor(duplicateValues(automationJob))
          }
          onDelete={() => deleteAutomation(automationJob)}
          onStop={run => void stopAutomationRun(automationJob, run)}
          onApprove={() => void resolveAutomation(automationJob, 'approve')}
          onSession={select}
          onLoadMore={() =>
            void automations.loadRuns(
              automationJob,
              automations.runs(automationJob).nextCursor,
            )
          }
          onRetryRuns={() => void automations.loadRuns(automationJob)}
        />
      )}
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
      <ShareWorkflowDialog
        target={shareTarget}
        api={window.nesvo.sharing}
        onOpenChange={open => {
          if (!open) setShareTarget(null);
        }}
      />
      <ImportWorkflowDialog
        offer={importOffers[0] ?? null}
        folders={importFolders}
        api={window.nesvo.sharing}
        onClose={() => setImportOffers(current => current.slice(1))}
        onImported={imported => {
          setImportOffers(current => current.slice(1));
          setDefinitionsRefresh(version => version + 1);
          openWorkflowEditor(
            'local',
            imported.directory,
            imported.workflowName,
          );
        }}
      />
      {newWorkflow && (
        <NewWorkflowDialog
          hostId={newWorkflow.hostId}
          directory={newWorkflow.directory}
          computers={store.computers}
          existingNames={async (hostId, directory) =>
            (
              await window.nesvo.workflows.listDefinitions(hostId, {
                directory,
              })
            ).workflows.map(workflow => workflow.name)
          }
          onManageComputers={() => setSettingsPage('computers')}
          onCreate={createWorkflow}
          onClose={() => setNewWorkflow(null)}
        />
      )}
      {editor && (
        <AutomationEditor
          key={editor.initial.id}
          initial={editor.initial}
          job={editorJob}
          editing={!!editor.jobKey}
          computers={automationComputers}
          statuses={hostId => store.providerStates(hostId)}
          onRefreshProvider={(provider, hostId) =>
            void store.refreshProvider(provider, hostId)
          }
          onManageComputers={() => setSettingsPage('computers')}
          onOpenPermissions={() => setSettingsPage('permissions')}
          reviewApi={desktopApi}
          onSave={(hostId, input, expectedRevision) =>
            window.nesvo.scheduledJobs.save(hostId, input, expectedRevision)
          }
          onRecover={async (hostId, id) => {
            await automations.reload(hostId);
            return (await window.nesvo.scheduledJobs.list(hostId)).find(
              job => job.id === id,
            );
          }}
          onSaved={job => {
            automations.mergeJobs([job]);
            if (navigationVersion.current !== editor.navigation) return;
            setEditor(null);
            openAutomations(entityKey(job));
          }}
          onClose={() => setEditor(null)}
        />
      )}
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
      <ConfirmDialog
        open={leaveEditor !== null}
        onOpenChange={open => {
          if (!open) setLeaveEditor(null);
        }}
        title="Leave the graph editor?"
        description="The workflow has unsaved changes. Leaving drops the edits made since the last save."
        cancelLabel="Keep editing"
        confirmLabel="Discard and leave"
        onConfirm={() => {
          const proceed = leaveEditor;
          setEditorDirty(false);
          proceed?.();
        }}
      />
    </div>
  );
  return (
    <AuthoritySettingsContext.Provider
      value={review =>
        guardEditor(() => {
          setAuthoritySettings(review);
          setAccountSettingsHostId(review.hostId);
          setSettingsPage(
            review.kind === 'phone-access' ? 'phone' : review.kind,
          );
        })
      }
    >
      {workspace}
    </AuthoritySettingsContext.Provider>
  );
}
