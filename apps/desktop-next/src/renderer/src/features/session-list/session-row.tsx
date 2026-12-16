import { PROVIDER_LABELS, type Session } from '@nesvo/contracts-next';
import { ShieldAlert } from 'lucide-react';
import { folderName } from '@/shared/lib/folder-name';
import { ListRow } from '@/shared/ui/list-row';
import { StatusDot } from '@/shared/ui/status-dot';
import { Text } from '@/shared/ui/text';
import { STATUS_LABELS, statusIndicator } from './status-labels';

export function SessionRow({
  session,
  isSelected,
  onSelect,
}: {
  session: Session;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const indicator = statusIndicator(session.status, session.awaitingApproval);
  const status = (
    <span data-status={session.status}>{STATUS_LABELS[session.status]}</span>
  );
  return (
    <ListRow
      density="two-line"
      selected={isSelected}
      aria-current={isSelected ? 'page' : undefined}
      onClick={onSelect}
      leading={
        <StatusDot
          size="md"
          tone={indicator.tone}
          variant={indicator.variant}
        />
      }
      title={<span title={session.title}>{session.title}</span>}
      meta={session.awaitingApproval ? undefined : status}
      description={
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate" title={session.folder}>
            {folderName(session.folder)} · {PROVIDER_LABELS[session.provider]}
          </span>
          <span className="min-w-0 flex-1" />
          {session.mode === 'full-access' ? (
            <ShieldAlert
              role="img"
              aria-label="Full access"
              className="size-3 shrink-0 text-warning-foreground"
            />
          ) : null}
          {session.awaitingApproval ? (
            <Text
              tone="warning"
              weight="medium"
              data-awaiting-approval=""
              className="shrink-0"
            >
              Needs you
            </Text>
          ) : null}
        </span>
      }
    />
  );
}
