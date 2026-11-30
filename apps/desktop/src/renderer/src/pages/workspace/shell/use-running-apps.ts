import type { DesktopSession as Session } from '@nesvo/contracts';
import { useRunningApps } from '@/features/running-apps/use-running-apps';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseWorkspaceRunningAppsInput = {
  browsing: boolean;
  creating: boolean;
  selected: Session | undefined;
  store: WorkspaceStore;
  sidebarOpen: boolean;
  viewportWidth: number;
  navigationOpen: boolean;
  runningAppsEnabled: boolean;
};

export function useWorkspaceRunningApps({
  browsing,
  creating,
  selected,
  store,
  sidebarOpen,
  viewportWidth,
  navigationOpen,
  runningAppsEnabled,
}: UseWorkspaceRunningAppsInput) {
  const forkSource = !browsing && !creating ? selected?.forkOf : null;
  const runningApps = useRunningApps(
    store.computers,
    store.sessions,
    runningAppsEnabled &&
      ((sidebarOpen && viewportWidth >= 768) || navigationOpen),
    runningAppsEnabled && !browsing && !creating ? (selected ?? null) : null,
  );
  return { forkSource, runningApps };
}
