import { useMemo } from 'react';
import type { DesktopSession as Session } from '@nesvo/contracts';
import { entityKey } from '@/shared/lib/host-key';
import type { useRunningApps } from '@/features/running-apps/use-running-apps';
import { desktopApi } from '../model/use-sessions';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

function createMessageFileCheck(
  readableMessageSession: string | null,
  selectedHostId: string,
) {
  const directories = new Map<string, Promise<Set<string>>>();
  return async (path: string) => {
    if (!readableMessageSession) return false;
    const directory = path.slice(0, Math.max(0, path.lastIndexOf('/')));
    let entries = directories.get(directory);
    if (!entries) {
      if (directories.size >= 64) return false;
      entries = desktopApi(selectedHostId)
        .listWorkspaceDirectory({
          sessionId: readableMessageSession,
          path: directory,
        })
        .then(
          result =>
            new Set(
              result.entries
                .filter(entry => entry.kind === 'file')
                .map(entry => entry.path),
            ),
          () => {
            directories.delete(directory);
            return new Set<string>();
          },
        );
      directories.set(directory, entries);
    }
    return (await entries).has(path);
  };
}

type UseMessageFileLinksInput = {
  selected: Session | undefined;
  store: WorkspaceStore;
  selectedHostId: string;
  runningApps: ReturnType<typeof useRunningApps>;
  hostSessions: Session[];
};

export function useMessageFileLinks({
  selected,
  store,
  selectedHostId,
  runningApps,
  hostSessions,
}: UseMessageFileLinksInput) {
  const readableMessageSession =
    selected && store.hostReady(selectedHostId) ? selected.id : null;
  const checkMessageFile = useMemo(
    () => createMessageFileCheck(readableMessageSession, selectedHostId),
    [readableMessageSession, selectedHostId],
  );
  const selectedApps = selected
    ? (runningApps.get(entityKey(selected)) ?? [])
    : [];
  const portOwner = (id: string) => {
    const session = hostSessions.find(item => item.id === id);
    if (!session) return 'Session';
    const role =
      session.role === 'worker'
        ? 'Worker'
        : session.parentId
          ? 'Child session'
          : 'Session';
    return role + ' · ' + session.title;
  };
  return { checkMessageFile, selectedApps, portOwner };
}
