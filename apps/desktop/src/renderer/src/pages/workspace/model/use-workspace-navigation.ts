import {
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import {
  type SessionGroup,
  type DesktopSession as Session,
  autonomyTargetModes,
} from '@nesvo/contracts';
import { providerModes } from '@/entities/session';
import type { EditorTarget } from '@/widgets/workflow-definitions';
import type { ThreadSetup } from '@/features/new-thread';
import {
  applyNewSessionDefaults,
  defaultProfileKey,
  readNewSessionDefaults,
} from '@/features/new-thread/new-session-defaults';
import type { AutomationValues } from '@/features/edit-automation';
import type { useDefaultSessionFolders } from '@/features/default-session-folder';
import type { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { readWorkspaceLocation } from '../location';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseNavigationStateInput = {
  initialSessionProvider: 'Claude Code' | 'Codex' | null | undefined;
};

export function useNavigationState({
  initialSessionProvider,
}: UseNavigationStateInput) {
  const [location] = useState(readWorkspaceLocation);
  const [selectedId, setSelectedId] = useState(location.selectedId);
  const [inbox, setInbox] = useState(location.inbox);
  const [costsView, setCostsView] = useState(false);
  const [showBudgets, setShowBudgets] = useState(false);
  const [automation, setAutomation] = useState(location.automation);
  const [editor, setEditor] = useState<{
    initial: AutomationValues;
    jobKey: string;
    navigation: number;
  } | null>(null);
  const [sessionTarget, setSessionTarget] = useState('');
  const [panel, setPanel] = useState<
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
  >(location.diff ? 'diff' : null);
  const [pullRequestsView, setPullRequestsView] = useState(false);
  const [workflowPage, setWorkflowPage] = useState<
    'workflows' | 'flows' | null
  >(null);
  const workflowsView = workflowPage !== null;
  const [workflowsSource, setWorkflowsSource] = useState({
    hostId: 'local',
    directory: '',
  });
  const [workflowsEditor, setWorkflowsEditor] = useState<EditorTarget | null>(
    null,
  );
  const [newWorkflow, setNewWorkflow] = useState<{
    hostId: string;
    directory: string;
  } | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [leaveEditor, setLeaveEditor] = useState<(() => void) | null>(null);
  const [diffTarget, setDiffTarget] = useState<{
    reviewId: string;
    path?: string;
  } | null>(location.diff);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [creating, setCreating] = useState(
    initialSessionProvider !== undefined,
  );
  const navigationVersion = useRef(0);
  return {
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
  };
}

type ResolveAutonomyModeInput = {
  computerAutonomy: ReturnType<typeof useComputerAutonomy>;
  store: WorkspaceStore;
};

export function resolveAutonomyMode({
  computerAutonomy,
  store,
}: ResolveAutonomyModeInput) {
  const withAutonomyMode = (setup: ThreadSetup): ThreadSetup => {
    const level = computerAutonomy.view(setup.hostId)?.autonomy.level ?? 'ask';
    const mode = autonomyTargetModes.auto[setup.provider];
    return level !== 'ask' &&
      !readNewSessionDefaults().mode &&
      providerModes(
        setup.provider,
        store.providerStates(setup.hostId)[setup.provider].status,
      ).includes(mode)
      ? { ...setup, mode }
      : setup;
  };
  return { withAutonomyMode };
}

type UseWorkspaceNavigationInput = {
  workflowsView: boolean;
  workflowsEditor: EditorTarget | null;
  editorDirty: boolean;
  setLeaveEditor: Dispatch<SetStateAction<(() => void) | null>>;
  setEditor: Dispatch<
    SetStateAction<{
      initial: AutomationValues;
      jobKey: string;
      navigation: number;
    } | null>
  >;
  setNewWorkflow: Dispatch<
    SetStateAction<{
      hostId: string;
      directory: string;
    } | null>
  >;
  navigationVersion: RefObject<number>;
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
  setDiffTarget: Dispatch<
    SetStateAction<{
      reviewId: string;
      path?: string;
    } | null>
  >;
  setCreating: Dispatch<SetStateAction<boolean>>;
  setSelectedId: Dispatch<SetStateAction<string>>;
  setSessionTarget: Dispatch<SetStateAction<string>>;
  setResultsOpen: Dispatch<SetStateAction<boolean>>;
  setMessageTarget: Dispatch<SetStateAction<{ id: string } | null>>;
  setInbox: Dispatch<SetStateAction<boolean>>;
  setCostsView: Dispatch<SetStateAction<boolean>>;
  setWorkflowPage: Dispatch<SetStateAction<'workflows' | 'flows' | null>>;
  setPullRequestsView: Dispatch<SetStateAction<boolean>>;
  setAutomation: Dispatch<SetStateAction<string>>;
  setNavigationOpen: Dispatch<SetStateAction<boolean>>;
  setInboxLink: Dispatch<
    SetStateAction<{
      hostId: string;
      id: string;
    } | null>
  >;
  setWorkflowsSource: Dispatch<
    SetStateAction<{ hostId: string; directory: string }>
  >;
  creating: boolean;
  selected: Session | undefined;
  threadSetup: ThreadSetup;
  setWorkflowsEditor: Dispatch<SetStateAction<EditorTarget | null>>;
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
  setPullRequestHandoff: Dispatch<SetStateAction<Session | null>>;
  setCreationGroup: Dispatch<
    SetStateAction<{
      hostId: string;
      groupId: string;
    } | null>
  >;
  setThreadSetup: Dispatch<SetStateAction<ThreadSetup>>;
  withAutonomyMode: (setup: ThreadSetup) => ThreadSetup;
  defaultFolders: ReturnType<typeof useDefaultSessionFolders>;
  setShowBudgets: Dispatch<SetStateAction<boolean>>;
};

export function useWorkspaceNavigation({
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
}: UseWorkspaceNavigationInput) {
  const guardEditor = (proceed: () => void) => {
    if (workflowsView && workflowsEditor && editorDirty)
      setLeaveEditor(() => proceed);
    else proceed();
  };
  const select = (id: string, targetId = '') => {
    guardEditor(() => selectNow(id, targetId));
  };
  const selectNow = (id: string, targetId = '') => {
    setEditor(null);
    setNewWorkflow(null);
    navigationVersion.current += 1;
    setPanel(null);
    setDiffTarget(null);
    setCreating(false);
    setSelectedId(id);
    setSessionTarget(targetId);
    setResultsOpen(targetId.startsWith('review-'));
    setMessageTarget(null);
    setInbox(false);
    setCostsView(false);
    setWorkflowPage(null);
    setPullRequestsView(false);
    setAutomation('');
    setNavigationOpen(false);
  };
  const openInbox = () =>
    guardEditor(() => {
      setInboxLink(null);
      openInboxNow();
    });
  const openInboxNow = () => {
    setEditor(null);
    setNewWorkflow(null);
    navigationVersion.current += 1;
    setPanel(null);
    setDiffTarget(null);
    setCreating(false);
    setInbox(true);
    setCostsView(false);
    setWorkflowPage(null);
    setPullRequestsView(false);
    setAutomation('');
    setNavigationOpen(false);
  };
  const openWorkflows = () => guardEditor(() => openWorkflowsNow());
  const openFlows = () => guardEditor(() => openWorkflowsNow('flows'));
  const openWorkflowsNow = (page: 'workflows' | 'flows' = 'workflows') => {
    setEditor(null);
    setNewWorkflow(null);
    navigationVersion.current += 1;
    setWorkflowsSource(
      creating || !selected
        ? { hostId: threadSetup.hostId, directory: threadSetup.directory }
        : { hostId: selected.hostId, directory: selected.directory },
    );
    setPanel(null);
    setDiffTarget(null);
    setCreating(false);
    setInbox(false);
    setCostsView(false);
    setWorkflowsEditor(null);
    setAutomation('');
    setWorkflowPage(page);
    setPullRequestsView(false);
    setNavigationOpen(false);
  };
  const openPullRequests = () => guardEditor(openPullRequestsNow);
  const openPullRequestsNow = (handoff: Session | null = null) => {
    setEditor(null);
    setNewWorkflow(null);
    navigationVersion.current += 1;
    if (handoff || panel !== 'pull-request') setPanel(null);
    setDiffTarget(null);
    setCreating(false);
    setInbox(false);
    setCostsView(false);
    setWorkflowsEditor(null);
    setWorkflowPage(null);
    setAutomation('');
    setPullRequestsView(true);
    setPullRequestHandoff(handoff);
    setNavigationOpen(false);
  };
  const openAutomations = (target = 'list') =>
    guardEditor(() => openAutomationsNow(target));
  const openAutomationsNow = (target: string) => {
    setEditor(null);
    setNewWorkflow(null);
    navigationVersion.current += 1;
    setPanel(null);
    setDiffTarget(null);
    setCreating(false);
    setInbox(false);
    setCostsView(false);
    setWorkflowsEditor(null);
    setWorkflowPage(null);
    setPullRequestsView(false);
    setAutomation(target);
    setNavigationOpen(false);
  };
  const openCreate = () =>
    guardEditor(() => {
      setCreationGroup(null);
      setThreadSetup(previous =>
        withAutonomyMode(
          applyNewSessionDefaults(
            previous,
            undefined,
            defaultFolders.folders[previous.hostId] ?? null,
          ),
        ),
      );
      openCreateNow();
    });
  const openCreateInGroup = (hostId: string, group: SessionGroup) =>
    guardEditor(() => {
      const { directory, provider, model, mode, profileId } = group.defaults;
      setThreadSetup(current => {
        const defaults = readNewSessionDefaults();
        const previous = applyNewSessionDefaults(
          { ...current, hostId },
          defaults,
          defaultFolders.folders[hostId] ?? null,
        );
        const switched = !!provider && provider !== previous.provider;
        return {
          ...previous,
          hostId,
          directory: directory ?? previous.directory,
          provider: provider ?? previous.provider,
          profileId:
            profileId === undefined
              ? (defaults.profileIds[
                  defaultProfileKey(hostId, provider ?? previous.provider)
                ] ?? null)
              : profileId,
          model: model ?? (switched ? '' : previous.model),
          effort: switched || model ? '' : previous.effort,
          mode: mode ?? (switched ? 'read-only' : previous.mode),
        };
      });
      setCreationGroup({ hostId, groupId: group.id });
      openCreateNow();
    });
  const openCreateNow = () => {
    navigationVersion.current += 1;
    setNavigationOpen(false);
    setPanel(null);
    setDiffTarget(null);
    setInbox(false);
    setCostsView(false);
    setWorkflowPage(null);
    setPullRequestsView(false);
    setAutomation('');
    setCreating(true);
  };
  const openCosts = () => openCostsView(false);
  const openCostsView = (budgets: boolean) =>
    guardEditor(() => {
      navigationVersion.current += 1;
      setPanel(null);
      setDiffTarget(null);
      setCreating(false);
      setInbox(false);
      setWorkflowsEditor(null);
      setWorkflowPage(null);
      setPullRequestsView(false);
      setAutomation('');
      setNavigationOpen(false);
      setShowBudgets(budgets);
      setCostsView(true);
    });
  return {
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
  };
}
