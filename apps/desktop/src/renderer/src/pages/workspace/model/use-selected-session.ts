import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { entityKey } from '@/shared/lib/host-key';
import { hasEarlierMessages } from '@nesvo/contracts';
import { readSeen, writeSeen } from '../seen-store';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseSeenSessionsInput = {
  store: WorkspaceStore;
};

export function useSeenSessions({ store }: UseSeenSessionsInput) {
  const [seen, setSeen] = useState<Record<string, number>>(readSeen);
  useEffect(() => writeSeen(seen), [seen]);
  const [seenSeeded, setSeenSeeded] = useState(false);
  if (!seenSeeded && store.sessions.length > 0) {
    setSeenSeeded(true);
    if (Object.keys(seen).length === 0)
      setSeen(
        Object.fromEntries(
          store.sessions.map(session => [entityKey(session), session.revision]),
        ),
      );
  }
  return { seen, setSeen };
}

type UseSelectedSessionInput = {
  store: WorkspaceStore;
  selectedId: string;
  messageTarget: { id: string } | null;
  browsing: boolean;
  creating: boolean;
  setSeen: Dispatch<SetStateAction<Record<string, number>>>;
  seen: Record<string, number>;
};

export function useSelectedSession({
  store,
  selectedId,
  messageTarget,
  browsing,
  creating,
  setSeen,
  seen,
}: UseSelectedSessionInput) {
  const selected =
    store.sessions.find(session => entityKey(session) === selectedId) ??
    store.sessions[0];
  const selectedKey = selected ? entityKey(selected) : '';
  const selectedLoaded = !!selected;
  const { openSession, loadEarlier } = store;
  useEffect(() => {
    if (selectedLoaded) openSession(selectedKey);
  }, [openSession, selectedKey, selectedLoaded]);
  const targetMissing =
    !!messageTarget &&
    !!selected &&
    hasEarlierMessages(selected) &&
    !selected.messages.some(message => message.id === messageTarget.id);
  const selectedFirstMessage = selected?.messages[0]?.id ?? '';
  useEffect(() => {
    if (!targetMissing) return;
    void loadEarlier(selectedKey).catch(() => undefined);
  }, [targetMissing, selectedFirstMessage, selectedKey, loadEarlier]);
  const selectedRevision = selected?.revision ?? 0;
  const selectedVisible = !browsing && !creating;
  const markSeen = useCallback(() => {
    if (!selectedKey || !selectedVisible || !document.hasFocus()) return;
    setSeen(previous => {
      if (previous[selectedKey] === selectedRevision) return previous;
      const next = { ...previous };
      delete next[selectedKey];
      next[selectedKey] = selectedRevision;
      return next;
    });
  }, [selectedKey, selectedRevision, selectedVisible, setSeen]);
  useEffect(() => {
    markSeen();
    window.addEventListener('focus', markSeen);
    return () => window.removeEventListener('focus', markSeen);
  }, [markSeen]);
  const unreadKeys = new Set(
    store.sessions
      .filter(session => {
        if (session.revision <= (seen[entityKey(session)] ?? 0)) return false;
        return (
          session.messages.at(-1)?.author === 'agent' ||
          ['completed', 'failed', 'interrupted', 'stopped'].includes(
            session.status,
          ) ||
          session.pendingApprovals.length > 0 ||
          session.delegations.some(item => item.status === 'pending')
        );
      })
      .map(entityKey),
  );
  const selectedHostId = selected?.hostId ?? 'local';
  const selectedComputer = store.computers.find(
    computer => computer.id === selectedHostId,
  );
  const orchestration = !!selectedComputer?.capabilities.includes(
    'coordinator-orchestration',
  );
  return {
    selected,
    selectedKey,
    openSession,
    loadEarlier,
    unreadKeys,
    selectedHostId,
    selectedComputer,
    orchestration,
  };
}
