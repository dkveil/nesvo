import type { DesktopSession as Session } from '@nesvo/contracts';
import { entityKey } from '@/shared/lib/host-key';
import { addCodeComment } from '@/features/code-comments/store';
import type { AgentCommentTarget } from '@/features/code-comments/agent-target';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseHostCapabilitiesInput = {
  store: WorkspaceStore;
};

export function useHostCapabilities({ store }: UseHostCapabilitiesInput) {
  const supportsSessionWorkflow = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('session-workflow');
  const supportsMcp = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('mcp-servers');
  const supportsSessionFork = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('session-fork');
  const supportsResume = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('session-resume');
  const supportsMergedCleanup = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('merged-worktree-cleanup');
  const supportsCompaction = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('conversation-compaction');
  const supportsInlineAttachments = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('inline-attachments');
  const codeCommentsBlockedReason = (target: Session | null) => {
    if (!target) return 'Open a session to send comments to the agent.';
    return store.computers
      .find(computer => computer.id === target.hostId)
      ?.capabilities.includes('code-comments')
      ? ''
      : 'Update this computer’s Nesvo host to send code comments to the agent.';
  };
  const agentCommentsFor = (
    target: Session | null,
    preferred: boolean,
    onAdded: (target: Session) => void,
  ): AgentCommentTarget => ({
    title: target?.title ?? '',
    blockedReason: codeCommentsBlockedReason(target),
    preferred,
    add: comment => {
      if (!target || !addCodeComment(entityKey(target), comment)) return false;
      onAdded(target);
      return true;
    },
  });
  const supportsSessionChanges = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('session-changes');
  const supportsModes = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('permission-modes');
  const supportsAutonomy = (hostId: string) =>
    store.hostReady(hostId) &&
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('claude-autonomy');
  const hostOffline = (hostId: string) => {
    const computer = store.computers.find(item => item.id === hostId);
    return store.hostReady(hostId)
      ? ''
      : `${computer?.name ?? 'This computer'} is offline. Connect it to manage this automation.`;
  };
  return {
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
  };
}
