import type { DesktopSession as Session, Computer } from '@nesvo/contracts';
import { desktopApi } from '../use-sessions';
import { useProviderUsage } from '../use-provider-usage';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseWorkspaceUsageInput = {
  store: WorkspaceStore;
  selectedHostId: string;
  selected: Session | undefined;
  selectedComputer: Computer | undefined;
};

export function useWorkspaceUsage({
  store,
  selectedHostId,
  selected,
  selectedComputer,
}: UseWorkspaceUsageInput) {
  const usageTerminal =
    store.sessions
      .filter(
        session =>
          session.hostId === selectedHostId &&
          (session.profileId ?? null) === (selected?.profileId ?? null),
      )
      .flatMap(session =>
        session.messages
          .filter(message => message.author === 'agent' && message.completedAt)
          .map(message => `${message.completedAt}/${message.runId}`),
      )
      .sort()
      .at(-1) ?? '';
  const usage = useProviderUsage(
    selectedHostId,
    store.hostReady(selectedHostId),
    window.nesvo ? desktopApi(selectedHostId) : undefined,
    usageTerminal,
    selected?.profileId
      ? { id: selected.profileId, provider: selected.provider }
      : undefined,
  );
  const usageProps = {
    hostId: selectedHostId,
    computerName: selectedComputer?.name ?? 'Local',
    connected: store.hostReady(selectedHostId),
    states: usage.states,
    onRefresh: () => void usage.refresh(),
  };
  const connection: 'ready' | 'connecting' | 'unavailable' = store.hostReady(
    selectedHostId,
  )
    ? 'ready'
    : selectedComputer?.status === 'connecting' ||
        selectedComputer?.status === 'syncing'
      ? 'connecting'
      : 'unavailable';
  return { usage, usageProps, connection };
}
