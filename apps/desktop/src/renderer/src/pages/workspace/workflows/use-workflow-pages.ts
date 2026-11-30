import {
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import type { DesktopSession as Session, WorkflowRun } from '@nesvo/contracts';
import { errorDetail, type Provider } from '@/entities/session';
import type { EditorTarget } from '@/widgets/workflow-definitions';
import type { NewWorkflowDraft } from '@/features/new-workflow/new-workflow-dialog';
import { resolveGate } from '@/features/new-thread/workflow-choice';
import { entityKey } from '@/shared/lib/host-key';
import { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import { desktopApi } from '../use-sessions';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseWorkflowPageStateInput = {
  workflowsEditor: EditorTarget | null;
  store: WorkspaceStore;
};

export function useWorkflowPageState({
  workflowsEditor,
  store,
}: UseWorkflowPageStateInput) {
  const [definitionsRefresh, setDefinitionsRefresh] = useState(0);
  const [workflowPending, setWorkflowPending] = useState<
    Record<string, boolean>
  >({});
  const [workflowErrors, setWorkflowErrors] = useState<Record<string, string>>(
    {},
  );
  const workflowRequests = useRef(new Set<string>());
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
  return {
    definitionsRefresh,
    setDefinitionsRefresh,
    editorRunOverlay,
    workflowPending,
    setWorkflowPending,
    workflowErrors,
    setWorkflowErrors,
    workflowRequests,
  };
}

type CreateWorkflowActionsInput = {
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  store: WorkspaceStore;
  guardEditor: (proceed: () => void) => void;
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
  setInbox: Dispatch<SetStateAction<boolean>>;
  setCostsView: Dispatch<SetStateAction<boolean>>;
  setAutomation: Dispatch<SetStateAction<string>>;
  setWorkflowPage: Dispatch<SetStateAction<'workflows' | 'flows' | null>>;
  setPullRequestsView: Dispatch<SetStateAction<boolean>>;
  setNavigationOpen: Dispatch<SetStateAction<boolean>>;
  setWorkflowsSource: Dispatch<
    SetStateAction<{ hostId: string; directory: string }>
  >;
  setWorkflowsEditor: Dispatch<SetStateAction<EditorTarget | null>>;
  select: (id: string, targetId?: string) => void;
  setNewWorkflow: Dispatch<
    SetStateAction<{
      hostId: string;
      directory: string;
    } | null>
  >;
  selectedRun: WorkspaceStore['workflowRuns'][number] | undefined;
  workflowRequests: RefObject<Set<string>>;
  setWorkflowPending: Dispatch<SetStateAction<Record<string, boolean>>>;
  setWorkflowErrors: Dispatch<SetStateAction<Record<string, string>>>;
};

export function createWorkflowActions({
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
}: CreateWorkflowActionsInput) {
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
  return {
    assignWorkflow,
    openWorkflowEditor,
    runAssignedWorkflow,
    createWorkflow,
    controlWorkflow,
    stopWorkflowRun,
  };
}

type UseWorkflowAutonomyInput = {
  workflowsEditor: EditorTarget | null;
  selectedHostId: string;
  supportsAutonomy: (hostId: string) => boolean;
};

export function useWorkflowAutonomy({
  workflowsEditor,
  selectedHostId,
  supportsAutonomy,
}: UseWorkflowAutonomyInput) {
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
  return {
    workflowAutonomy,
    workflowFullAccess,
    setWorkflowFullAccess,
    confirmedWorkflow,
    rememberWorkflowConfirmation,
  };
}
