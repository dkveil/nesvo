import { useEffect } from 'react';
import type { DesktopApi, WorktreeProviderReply } from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';

type EffectiveWorktree = Extract<
  WorktreeProviderReply,
  { action: 'effective' }
>;

const PREVIEW_DELAY_MS = 350;

export function useWorktreePreview({
  api,
  enabled,
  hostId,
  directory,
  title,
  branch,
  onPreview,
}: {
  api: Pick<DesktopApi, 'customWorktreeProviders'>;
  enabled: boolean;
  hostId: string;
  directory: string;
  title: string;
  branch: string;
  onPreview: (preview: EffectiveWorktree) => void;
}) {
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const timer = setTimeout(() => {
      void api
        .customWorktreeProviders(
          {
            action: 'effective',
            directory,
            title,
            branch: branch.trim() || undefined,
          },
          hostId,
        )
        .then(
          result => {
            if (current && result.action === 'effective') onPreview(result);
          },
          reason => {
            if (current)
              onPreview({
                action: 'effective',
                provider: null,
                branch: null,
                reason: errorDetail(reason),
              });
          },
        );
    }, PREVIEW_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [api, branch, directory, enabled, hostId, onPreview, title]);
}
