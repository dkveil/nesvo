import { useEffect, useState } from 'react';
import type { WorkflowImportOffer } from '@nesvo/contracts';
import type { ShareTarget } from '@/features/share-workflow';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseWorkflowImportsInput = {
  workflowsSource: { hostId: string; directory: string };
  store: WorkspaceStore;
};

export function useWorkflowImports({
  workflowsSource,
  store,
}: UseWorkflowImportsInput) {
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [importOffers, setImportOffers] = useState<WorkflowImportOffer[]>([]);
  useEffect(() => {
    const sharing = window.nesvo.sharing;
    const take = () =>
      void sharing.takeImports().then(
        offers => {
          if (offers.length)
            setImportOffers(current => [...current, ...offers]);
        },
        () => undefined,
      );
    take();
    return sharing.onImportAvailable(take);
  }, []);
  const importFolders = [
    ...new Set(
      [
        workflowsSource.hostId === 'local' ? workflowsSource.directory : '',
        ...store.sessions
          .filter(session => session.hostId === 'local')
          .map(
            session => session.worktree?.projectDirectory ?? session.directory,
          ),
      ].filter(Boolean),
    ),
  ].slice(0, 12);
  return {
    shareTarget,
    setShareTarget,
    importOffers,
    setImportOffers,
    importFolders,
  };
}
