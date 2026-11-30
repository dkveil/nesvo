import {
  lazy,
  Suspense,
  type Dispatch,
  type SetStateAction,
  type ReactElement,
} from 'react';
import type {
  DesktopSession as Session,
  AssistantChange,
} from '@nesvo/contracts';
import type { EditorTarget } from '@/widgets/workflow-definitions';
import type { AssistantContext } from '@/widgets/workflow-assistant';
import type { ShareTarget } from '@/features/share-workflow';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { StatusMessage } from '@/shared/ui/status-message';
import type { useFlowWake } from '@/widgets/workflow-flows/use-flow-wake';
import type { useInboxItems } from '@/features/inbox-rules';
import type { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
  WorkflowRunSnapshot,
  WorkflowFullAccessTarget,
} from '@/pages/workspace/model/types';
import { WorkflowAssistantDock } from './workflow-assistant';

type WorkflowEditorPaneProps = {
  workflowsEditor: EditorTarget;
  store: WorkspaceStore;
  workflowAutonomy: ReturnType<typeof useClaudeAutonomy>;
  selected: Session | undefined;
  setWorkflowsEditor: Dispatch<SetStateAction<EditorTarget | null>>;
  setEditorDirty: Dispatch<SetStateAction<boolean>>;
  setShareTarget: Dispatch<SetStateAction<ShareTarget | null>>;
  setWorkflowFullAccess: Dispatch<
    SetStateAction<WorkflowFullAccessTarget | null>
  >;
  editorRunOverlay:
    | { run: WorkflowRunSnapshot; steps: WorkspaceStore['workflowSteps'] }
    | undefined;
  openInbox: () => void;
  select: (id: string, targetId?: string) => void;
  editorAssistantAdded: string[];
  assistantChangesFor: (hostId: string) => AssistantChange[];
  assistantRefusalsFor: (hostId: string) => {
    conversationId: string;
    messageId: string;
    kind:
      | 'workflow'
      | 'automation'
      | 'decision'
      | 'step'
      | 'lesson'
      | 'gate-rule'
      | 'project-profile'
      | null;
    op: 'create' | 'update' | 'delete' | null;
    target:
      | {
          type: 'definition';
          root: 'project' | 'global';
          path: string;
          name: string;
        }
      | { type: 'automation'; automationId: string }
      | null;
    summary: string;
    reason: 'unavailable' | 'invalid' | 'conflict' | 'unsafe';
    issues: {
      severity: 'error' | 'warning';
      path: string;
      line: number | null;
      message: string;
    }[];
    at: string;
  }[];
  automations: WorkspaceAutomations;
  openSession: (key: string) => void;
  stopAssistantSession: (hostId: string, sessionId: string) => Promise<void>;
  undoAssistantChange: (
    hostId: string,
    change: AssistantChange,
  ) => ReturnType<typeof window.nesvo.workflows.assistantUndo>;
  canOpenAssistantChange: (
    inEditor: boolean,
  ) => (change: AssistantChange) => boolean;
  loadAssistantChanges: (
    hostId: string,
    conversationId: string,
  ) => Promise<void>;
  openAssistantChange: (hostId: string, change: AssistantChange) => void;
};

export function WorkflowEditorPane({
  workflowsEditor,
  store,
  workflowAutonomy,
  selected,
  setWorkflowsEditor,
  setEditorDirty,
  setShareTarget,
  setWorkflowFullAccess,
  editorRunOverlay,
  openInbox,
  select,
  editorAssistantAdded,
  assistantChangesFor,
  assistantRefusalsFor,
  automations,
  openSession,
  stopAssistantSession,
  undoAssistantChange,
  canOpenAssistantChange,
  loadAssistantChanges,
  openAssistantChange,
}: WorkflowEditorPaneProps) {
  return (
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
          fullAccessEnabled: workflowAutonomy.data?.fullAccessEnabled === true,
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
                void store.refreshProvider(provider, workflowsEditor.hostId)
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
                loadAssistantChanges(workflowsEditor.hostId, conversationId)
              }
              onOpenChange={change => {
                if (
                  change.kind === 'step' &&
                  change.target.type === 'definition'
                )
                  context.onFocusStep(change.target.name);
                else openAssistantChange(workflowsEditor.hostId, change);
              }}
            />
          </Suspense>
        )}
      />
    </Suspense>
  );
}

type WorkflowFlowsPaneProps = {
  store: WorkspaceStore;
  flowWake: ReturnType<typeof useFlowWake>;
  inboxRules: ReturnType<typeof useInboxItems>;
  routeOf: (session: Session) => 'inbox' | 'parent' | 'both';
  select: (id: string, targetId?: string) => void;
  setInboxLink: Dispatch<
    SetStateAction<{
      hostId: string;
      id: string;
    } | null>
  >;
  openInboxNow: () => void;
};

export function WorkflowFlowsPane({
  store,
  flowWake,
  inboxRules,
  routeOf,
  select,
  setInboxLink,
  openInboxNow,
}: WorkflowFlowsPaneProps) {
  return (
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
  );
}

type WorkflowDefinitionsPaneProps = {
  setAssistantDrawerHost: Dispatch<SetStateAction<HTMLDivElement | null>>;
  store: WorkspaceStore;
  workflowsSource: { hostId: string; directory: string };
  definitionsRefresh: number;
  listAssistantAdded: string[];
  setWorkflowsSource: Dispatch<
    SetStateAction<{ hostId: string; directory: string }>
  >;
  setWorkflowPage: Dispatch<SetStateAction<'workflows' | 'flows' | null>>;
  setNewWorkflow: Dispatch<
    SetStateAction<{
      hostId: string;
      directory: string;
    } | null>
  >;
  setWorkflowsEditor: Dispatch<SetStateAction<EditorTarget | null>>;
  setShareTarget: Dispatch<SetStateAction<ShareTarget | null>>;
  assistantDock: (
    hostId: string,
    directory: string,
    context: AssistantContext,
    onApplied: () => void,
  ) => ReactElement;
  refreshAfterAssistant: (hostId: string) => void;
};

export function WorkflowDefinitionsPane({
  setAssistantDrawerHost,
  store,
  workflowsSource,
  definitionsRefresh,
  listAssistantAdded,
  setWorkflowsSource,
  setWorkflowPage,
  setNewWorkflow,
  setWorkflowsEditor,
  setShareTarget,
  assistantDock,
  refreshAfterAssistant,
}: WorkflowDefinitionsPaneProps) {
  return (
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
  );
}

const WorkflowDefinitions = lazy(
  () => import('@/widgets/workflow-definitions'),
);

const WorkflowFlows = lazy(() => import('@/widgets/workflow-flows'));

const WorkflowGraphEditor = lazy(
  () => import('@/widgets/workflow-graph-editor'),
);
