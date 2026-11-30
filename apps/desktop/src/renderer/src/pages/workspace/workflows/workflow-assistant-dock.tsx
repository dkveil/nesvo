import {
  Suspense,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import type { EditorTarget } from '@/widgets/workflow-definitions';
import type { AssistantContext } from '@/widgets/workflow-assistant';
import type { AssistantChange } from '@nesvo/contracts';
import type { AutomationValues } from '@/features/edit-automation';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { desktopApi } from '../use-sessions';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';
import { WorkflowAssistantDock } from './workflow-assistant';

type CreateWorkflowAssistantDockInput = {
  store: WorkspaceStore;
  automations: WorkspaceAutomations;
  setDefinitionsRefresh: Dispatch<SetStateAction<number>>;
  openAutomations: (target?: string) => void;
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
  assistantDrawerHost: HTMLDivElement | null;
  editor: {
    initial: AutomationValues;
    jobKey: string;
    navigation: number;
  } | null;
  newWorkflow: {
    hostId: string;
    directory: string;
  } | null;
  automation: string;
  select: (id: string, targetId?: string) => void;
  openSession: (key: string) => void;
};

export function createWorkflowAssistantDock({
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
}: CreateWorkflowAssistantDockInput) {
  const assistantChangesFor = (hostId: string) =>
    store.assistantChanges[hostId] ?? [];
  const assistantRefusalsFor = (hostId: string) =>
    store.assistantRefusals[hostId] ?? [];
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
  return {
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
  };
}
