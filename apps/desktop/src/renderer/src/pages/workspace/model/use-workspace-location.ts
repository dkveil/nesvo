import { useEffect } from 'react';
import type { DesktopReview as Review } from '@nesvo/contracts';
import { saveWorkspaceLocation } from '../location';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseWorkspaceLocationInput = {
  store: WorkspaceStore;
  selectedKey: string;
  inbox: boolean;
  automation: string;
  panel:
    | 'diff'
    | 'files'
    | 'skills'
    | 'pull-request'
    | 'changes'
    | 'terminal'
    | 'details'
    | 'context'
    | 'child-work'
    | null;
  diffReview: Review | undefined;
  diffTarget: {
    reviewId: string;
    path?: string;
  } | null;
};

export function useWorkspaceLocation({
  store,
  selectedKey,
  inbox,
  automation,
  panel,
  diffReview,
  diffTarget,
}: UseWorkspaceLocationInput) {
  useEffect(() => {
    if (
      store.loading ||
      store.error ||
      store.reviewsLoading ||
      store.reviewsError
    )
      return;
    saveWorkspaceLocation({
      selectedId: selectedKey,
      inbox,
      automation,
      diff: !inbox && panel === 'diff' && diffReview ? diffTarget : null,
    });
  }, [
    selectedKey,
    inbox,
    automation,
    panel,
    diffReview,
    diffTarget,
    store.loading,
    store.error,
    store.reviewsLoading,
    store.reviewsError,
  ]);
}
