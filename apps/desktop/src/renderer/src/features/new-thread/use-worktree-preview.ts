import { useEffect } from 'react';
import {
  worktreeTaskFieldsSchema,
  type DesktopApi,
  type WorktreeProviderReply,
} from '@nesvo/contracts';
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
  taskType,
  ticket,
  onPreview,
}: {
  api: Pick<DesktopApi, 'customWorktreeProviders'>;
  enabled: boolean;
  hostId: string;
  directory: string;
  title: string;
  branch: string;
  taskType: string;
  ticket: string;
  onPreview: (preview: EffectiveWorktree) => void;
}) {
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const timer = setTimeout(() => {
      const fields = worktreeTaskFieldsSchema.safeParse({
        type: taskType || undefined,
        ticket: ticket || undefined,
      });
      if (!fields.success) return;
      void api
        .customWorktreeProviders(
          {
            action: 'effective',
            directory,
            title,
            branch: branch.trim() || undefined,
            fields: fields.data,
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
  }, [
    api,
    branch,
    directory,
    enabled,
    hostId,
    onPreview,
    taskType,
    ticket,
    title,
  ]);
}
