import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import {
  type DesktopSession as Session,
  type SessionMode,
  listSubsessions,
  subsessionOverview,
  type Computer,
} from '@nesvo/contracts';
import { folderBlocker } from '@/entities/session';
import { entityKey } from '@/shared/lib/host-key';
import { useCoordinatorWake } from '@/widgets/delegations/use-coordinator-wake';
import { useFlowWake } from '@/widgets/workflow-flows/use-flow-wake';
import type { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import { useSessionWorktreeRecipe } from '@/features/worktree-recipe';
import {
  isRecipeHolding,
  supportsWorktreeRecipes,
} from '@/entities/worktree-recipe';
import { useSessionIngressHistory } from '@/features/session-ingress/use-session-ingress-history';
import { useProfileStatus } from '@/features/provider-profiles/use-profile-status';
import { desktopApi } from '../use-sessions';
import { useMcpConnections } from '@/features/session-mcp/use-mcp-connections';
import { useMcpConfiguration } from '@/features/session-mcp/use-mcp-configuration';
import type {
  WorkspaceStore,
  ChildWorkTarget,
} from '@/pages/workspace/model/types';

type UseConversationAutonomyInput = {
  selectedHostId: string;
  supportsAutonomy: (hostId: string) => boolean;
  computerAutonomy: ReturnType<typeof useComputerAutonomy>;
  supportsModes: (hostId: string) => boolean;
  modeSelections: Record<string, SessionMode | null>;
};

export function useConversationAutonomy({
  selectedHostId,
  supportsAutonomy,
  computerAutonomy,
  supportsModes,
  modeSelections,
}: UseConversationAutonomyInput) {
  const autonomy = useClaudeAutonomy(
    selectedHostId,
    supportsAutonomy(selectedHostId),
  );
  const selectedAutonomyLevel =
    computerAutonomy.view(selectedHostId)?.autonomy.level;
  const refreshClaudeAutonomy = autonomy.execute;
  const claudeAutonomyReady = supportsAutonomy(selectedHostId);
  useEffect(() => {
    if (claudeAutonomyReady && selectedAutonomyLevel)
      void refreshClaudeAutonomy({ action: 'read' }).catch(() => undefined);
  }, [claudeAutonomyReady, refreshClaudeAutonomy, selectedAutonomyLevel]);
  const [fullAccessTarget, setFullAccessTarget] = useState<Session | null>(
    null,
  );
  const pendingModeOf = (target: Session) => {
    if (!supportsModes(target.hostId)) return null;
    const mode = modeSelections[entityKey(target)] ?? null;
    return mode === 'full-access' && !autonomy.data?.fullAccessEnabled
      ? null
      : mode;
  };
  return { pendingModeOf, autonomy, fullAccessTarget, setFullAccessTarget };
}

type UseCoordinatorContextInput = {
  selected: Session | undefined;
  store: WorkspaceStore;
  orchestration: boolean;
  workflowPage: 'workflows' | 'flows' | null;
  selectedHostId: string;
  childWork: ChildWorkTarget | null;
  setDiffTarget: Dispatch<
    SetStateAction<{
      reviewId: string;
      path?: string;
    } | null>
  >;
  setChildWork: Dispatch<SetStateAction<ChildWorkTarget | null>>;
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
  rememberDiffTrigger: (trigger: HTMLElement | null) => void;
};

export function useCoordinatorContext({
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
}: UseCoordinatorContextInput) {
  const coordinatorChildren = selected
    ? store.sessions.filter(
        child =>
          child.hostId === selected.hostId && child.parentId === selected.id,
      )
    : [];
  const wakeControl = useCoordinatorWake(
    orchestration &&
      workflowPage !== 'flows' &&
      selected &&
      coordinatorChildren.length &&
      store.hostReady(selectedHostId)
      ? window.nesvo
      : undefined,
    selectedHostId,
    selected?.id ?? null,
  );
  const flowWake = useFlowWake(
    store.computers,
    store.sessions,
    workflowPage === 'flows',
  );
  const inspectedChild =
    childWork &&
    store.sessions.find(
      child =>
        child.hostId === childWork.hostId &&
        child.id === childWork.childId &&
        child.parentId === childWork.coordinatorId,
    );
  const inspectChild = (
    child: Session,
    trigger: HTMLElement,
    runId?: string,
  ) => {
    if (!selected || !orchestration || child.parentId !== selected.id) return;
    rememberDiffTrigger(trigger);
    setDiffTarget(null);
    setChildWork({
      hostId: selected.hostId,
      coordinatorId: selected.id,
      childId: child.id,
      runId: runId ?? null,
    });
    setPanel('child-work');
  };
  return {
    coordinatorChildren,
    wakeControl,
    flowWake,
    inspectedChild,
    inspectChild,
  };
}

type UseConversationContextInput = {
  selectedComputer: Computer | undefined;
  selected: Session | undefined;
  selectedHostId: string;
  connection: 'connecting' | 'ready' | 'unavailable';
  supportsMcp: (hostId: string) => boolean;
  store: WorkspaceStore;
};

export function useConversationContext({
  selectedComputer,
  selected,
  selectedHostId,
  connection,
  supportsMcp,
  store,
}: UseConversationContextInput) {
  const supportsMcpTrust = !!selectedComputer?.capabilities.includes(
    'repository-mcp-trust',
  );
  const isolatedMcp = !!(
    selected?.parentId ||
    selected?.role === 'worker' ||
    selected?.workflowRunId ||
    selected?.workflowStepId ||
    selected?.scheduledJobId
  );
  const mcpConfiguration = useMcpConfiguration(
    selectedHostId,
    selected?.id,
    supportsMcpTrust && !isolatedMcp && selected
      ? selected.runId + ':' + selected.status
      : null,
    connection === 'ready' && supportsMcp(selectedHostId),
  );
  const [externalReceipt, setExternalReceipt] = useState<{
    key: string;
    id: string;
  } | null>(null);
  const externalEntries = useSessionIngressHistory(
    selectedHostId,
    selected?.id,
    connection === 'ready' &&
      !!selectedComputer?.capabilities.includes('external-session-messages'),
  );
  const reviewRepository = mcpConfiguration.list?.repository;
  const mcpConnections = useMcpConnections(
    selectedHostId,
    selected ? { sessionId: selected.id } : undefined,
    connection === 'ready' &&
      !isolatedMcp &&
      !!selectedComputer?.capabilities.includes('mcp-auth'),
  );
  const parentSession = store.sessions.find(
    session =>
      session.id === selected?.parentId && session.hostId === selected?.hostId,
  );
  const workers = store.sessions.filter(
    session =>
      session.parentId === selected?.id && session.hostId === selected?.hostId,
  );
  const hostSessions = store.sessions.filter(
    session => session.hostId === selected?.hostId,
  );
  const subsessions = selected ? listSubsessions(selected, hostSessions) : [];
  const subsessionActivity = selected
    ? subsessionOverview(selected, hostSessions)
    : null;
  const selectedProfileStatus = useProfileStatus(
    window.nesvo ? desktopApi(selectedHostId) : undefined,
    selectedHostId,
    selected?.provider ?? 'Claude Code',
    selected?.profileId,
    store.hostReady(selectedHostId),
  );
  const hostProviderStates = store.providerStates(selectedHostId);
  const sessionStatuses = selected?.profileId
    ? {
        ...hostProviderStates,
        [selected.provider]: selectedProfileStatus.state,
      }
    : hostProviderStates;
  const selectedProviderState = selected
    ? sessionStatuses[selected.provider]
    : undefined;
  const activeRun = !selected
    ? undefined
    : selected.status === 'running' || selected.status === 'stopping'
      ? selected
      : folderBlocker(selected, store.sessions);
  const sessionRecipe = useSessionWorktreeRecipe(
    selected?.worktree &&
      supportsWorktreeRecipes(selectedComputer) &&
      store.hostReady(selectedHostId)
      ? desktopApi(selectedHostId)
      : undefined,
    selected?.worktree ? selected.id : undefined,
    `${selected?.worktree?.state ?? ''}:${selected?.status ?? ''}`,
  );
  const folderBusy =
    !!activeRun || !!selected?.waitingFor || isRecipeHolding(sessionRecipe.run);
  const waitingSessionId = selected?.waitingFor
    ? selected.waitingFor.sessionId
    : activeRun?.id;
  const blockingSession = store.sessions.find(
    session =>
      session.id === waitingSessionId &&
      session.id !== selected?.id &&
      session.hostId === selectedHostId,
  );
  const selectedRun = selected?.workflowRunId
    ? store.workflowRuns.find(
        run =>
          run.id === selected.workflowRunId && run.hostId === selectedHostId,
      )
    : undefined;
  const selectedRunSteps = selectedRun
    ? store.workflowSteps.filter(
        step => step.runId === selectedRun.id && step.hostId === selectedHostId,
      )
    : [];
  const operationEnabled =
    connection === 'ready' && !store.loading && !store.error;
  return {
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
  };
}
