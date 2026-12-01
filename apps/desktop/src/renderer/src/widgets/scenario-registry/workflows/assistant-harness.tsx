import { useEffect, useState, type ReactNode } from 'react';
import type {
  AssistantChange,
  AssistantChangeRefusal,
  AssistantUndoResult,
  Computer,
  DefinitionIssue,
  DesktopSession,
  WorkflowAssistantChange,
} from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import WorkflowAssistantDock, {
  type AssistantContext,
  type AssistantProposal,
} from '@/widgets/workflow-assistant';
import {
  ProposalCard,
  type ProposalDecision,
} from '@/widgets/workflow-assistant/proposal-card';
import type { EditorDockContext } from '@/widgets/workflow-graph-editor';
import { localComputer } from '../fixtures/computers';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { seedAssistant, type AssistantSeed } from './assistant-fixtures';
import { PreloadScope, type PreloadOverrides } from './preload-scope';

const noop = () => undefined;
const resolved = async () => undefined;

export type AssistantHarnessProps = {
  statuses: ProviderStates;
  context: AssistantContext;
  directory: string;
  seed: AssistantSeed;
  sessions?: DesktopSession[];
  proposals?: Record<string, AssistantProposal>;
  changes?: AssistantChange[];
  lateChanges?: AssistantChange[];
  refusals?: AssistantChangeRefusal[];
  computers?: Computer[];
  open?: boolean;
  preload?: PreloadOverrides;
  onUndo?: (change: AssistantChange) => Promise<AssistantUndoResult>;
  children?: ReactNode;
};

const undone = async (
  change: AssistantChange,
): Promise<AssistantUndoResult> => ({
  status: 'undone',
  change: { ...change, status: 'undone' },
});

export const AssistantHarness = ({
  statuses,
  context,
  directory,
  seed,
  sessions = [],
  proposals = {},
  changes = [],
  lateChanges = [],
  refusals = [],
  computers = [localComputer()],
  open: initialOpen = true,
  preload = {},
  onUndo = undone,
  children,
}: AssistantHarnessProps) => {
  const [seeded] = useState(() => {
    seedAssistant('local', directory, context, seed);
    return true;
  });
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(initialOpen);
  const [listed, setListed] = useState(changes);
  useEffect(() => {
    if (!lateChanges.length) return;
    const timer = window.setTimeout(
      () => setListed(current => [...current, ...lateChanges]),
      50,
    );
    return () => window.clearTimeout(timer);
  }, [lateChanges]);
  return (
    <PreloadScope overrides={{ subscribe: () => noop, ...preload }}>
      <div
        ref={setHost}
        className="relative flex min-h-0 min-w-0 flex-1 overflow-x-clip"
      >
        <div className="min-w-0 flex-1">{children}</div>
        <div className="pointer-events-none absolute right-3 bottom-3 z-10">
          {seeded && (
            <WorkflowAssistantDock
              hostId="local"
              directory={directory}
              drawerHost={host}
              open={open}
              onDrawerOpenChange={setOpen}
              context={context}
              statuses={statuses}
              computers={computers}
              sessions={sessions}
              proposals={proposals}
              changes={listed}
              refusals={refusals}
              onRefreshProvider={noop}
              onApplied={noop}
              onOpenSession={noop}
              onLoadSession={noop}
              onStop={resolved}
              onUndo={onUndo}
              onOpenChange={noop}
              canOpenChange={() => true}
              onLoadChanges={resolved}
            />
          )}
        </div>
      </div>
    </PreloadScope>
  );
};

export const EditorAssistantDock = ({
  dock,
  statuses,
}: {
  dock: EditorDockContext;
  statuses: ProviderStates;
}) => {
  const context: AssistantContext = {
    view: 'editor',
    workflowName: dock.workflowName,
    document: dock.document,
    selection: dock.selection,
    humanGate: dock.humanGate,
  };
  const [seeded] = useState(() => {
    seedAssistant('local', PROJECT_DIRECTORY, context, { sessionId: null });
    return true;
  });
  return (
    seeded && (
      <WorkflowAssistantDock
        hostId="local"
        directory={PROJECT_DIRECTORY}
        drawerHost={dock.drawerHost}
        open={dock.open}
        onDrawerOpenChange={dock.onDrawerOpenChange}
        context={context}
        statuses={statuses}
        computers={[localComputer()]}
        sessions={[]}
        proposals={{}}
        changes={[]}
        refusals={[]}
        onRefreshProvider={noop}
        onApplied={dock.onApplied}
        onOpenSession={noop}
        onLoadSession={noop}
        onStop={resolved}
        onUndo={undone}
        onOpenChange={noop}
        canOpenChange={() => true}
        onLoadChanges={resolved}
      />
    )
  );
};

type ProposalHarnessProps = {
  directory: string;
  change: WorkflowAssistantChange;
  preload: PreloadOverrides;
  issues?: DefinitionIssue[];
  decision?: ProposalDecision | null;
  sessionId: string;
};

export const ProposalHarness = ({
  directory,
  change,
  preload,
  issues = [],
  decision: initialDecision = null,
  sessionId,
}: ProposalHarnessProps) => {
  const [decision, setDecision] = useState(initialDecision);
  return (
    <PreloadScope overrides={preload}>
      <div className="p-4">
        <ProposalCard
          hostId="local"
          directory={directory}
          sessionId={sessionId}
          sessionDirectory={PROJECT_DIRECTORY}
          change={change}
          issues={issues}
          document={null}
          decision={decision}
          connected
          onDecision={setDecision}
          onApplied={noop}
        />
      </div>
    </PreloadScope>
  );
};
