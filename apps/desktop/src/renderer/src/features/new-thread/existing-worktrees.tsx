import { useEffect, useState } from 'react';
import type {
  AttachWorktree,
  DesktopApi,
  WorktreeProviderReply,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { ListRow } from '@/shared/ui/list-row';
import { StatusMessage } from '@/shared/ui/status-message';

type Attachments = Extract<WorktreeProviderReply, { action: 'attachments' }>;

export type ExistingWorktreesProps = {
  api: Pick<DesktopApi, 'customWorktreeProviders'>;
  hostId: string;
  directory: string;
  adopted?: AttachWorktree;
  onAdopt: (choice: AttachWorktree) => void;
  onView: (directory: string) => void;
};

export function ExistingWorktrees({
  api,
  hostId,
  directory,
  adopted,
  onAdopt,
  onView,
}: ExistingWorktreesProps) {
  const [data, setData] = useState<Attachments>();
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    void api
      .customWorktreeProviders({ action: 'attachments', directory }, hostId)
      .then(
        result => {
          if (current && result.action === 'attachments') setData(result);
        },
        reason => {
          if (current) setError(errorDetail(reason));
        },
      );
    return () => {
      current = false;
    };
  }, [api, directory, hostId]);
  if (!data)
    return (
      <StatusMessage tone={error ? 'error' : 'loading'}>
        {error || 'Finding registered worktrees…'}
      </StatusMessage>
    );
  return (
    <div className="space-y-1" role="list" aria-label="Existing worktrees">
      {data.externalReason && (
        <StatusMessage tone="warning">{data.externalReason}</StatusMessage>
      )}
      {!data.rows.length && (
        <StatusMessage tone="info">No verified linked checkouts.</StatusMessage>
      )}
      {data.rows.map(({ dirty, ...row }) => (
        <ListRow
          key={row.checkout}
          role="listitem"
          density="two-line"
          size="sm"
          title={row.branch}
          description={`${dirty ? 'Existing changes' : 'Clean checkout'}, base ${row.base.slice(0, 8)}`}
          actionsPlacement="visible"
          actions={
            <>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => onView(row.checkout)}
              >
                Use folder
              </Button>
              <Button
                type="button"
                size="xs"
                variant={
                  adopted?.checkout === row.checkout ? 'default' : 'outline'
                }
                disabled={!!data.externalReason}
                onClick={() => onAdopt(row)}
              >
                {adopted?.checkout === row.checkout
                  ? 'Adopted'
                  : row.providerId
                    ? 'Adopt with provider'
                    : 'Adopt with Git'}
              </Button>
            </>
          }
        />
      ))}
    </div>
  );
}
