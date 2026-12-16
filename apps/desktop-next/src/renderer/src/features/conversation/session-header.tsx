import { PROVIDER_LABELS, type Session } from '@nesvo/contracts-next';
import {
  statusIndicator,
  STATUS_LABELS,
} from '@/features/session-list/status-labels';
import { folderName } from '@/shared/lib/folder-name';
import { Heading } from '@/shared/ui/heading';
import { StatusDot } from '@/shared/ui/status-dot';
import { Text } from '@/shared/ui/text';
import { TopBar } from '@/shared/ui/top-bar';

export function SessionHeader({ session }: { session: Session }) {
  const indicator = statusIndicator(session.status, session.awaitingApproval);
  const details = [
    PROVIDER_LABELS[session.provider],
    session.model,
    session.effort ? `${session.effort} effort` : null,
    folderName(session.folder),
  ].filter(Boolean);
  return (
    <TopBar asChild controlsInset className="gap-3 pl-5">
      <header>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Heading
            as="h1"
            title={session.title}
            className="max-w-[60%] min-w-12 shrink-0 truncate"
          >
            {session.title}
          </Heading>
          <Text
            size="2xs"
            tone="muted"
            className="min-w-0 truncate"
            title={session.folder}
          >
            {details.join(' · ')}
          </Text>
        </div>
        <span
          role="status"
          aria-label="Session status"
          data-status={session.status}
          className="flex shrink-0 items-center gap-1.5"
        >
          <StatusDot tone={indicator.tone} variant={indicator.variant} />
          {session.awaitingApproval ? (
            <Text size="xs" tone="warning" weight="medium">
              Needs you
            </Text>
          ) : (
            <Text size="xs" tone="muted">
              {STATUS_LABELS[session.status]}
            </Text>
          )}
        </span>
      </header>
    </TopBar>
  );
}
