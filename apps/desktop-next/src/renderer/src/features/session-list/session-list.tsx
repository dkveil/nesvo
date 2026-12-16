import type { Session } from '@nesvo/contracts-next';
import { SquarePen } from 'lucide-react';
import { BrandWordmark } from '@/shared/ui/brand-wordmark';
import { HelperText } from '@/shared/ui/helper-text';
import { ListRow } from '@/shared/ui/list-row';
import { Separator } from '@/shared/ui/separator';
import { StatusDot } from '@/shared/ui/status-dot';
import { Text } from '@/shared/ui/text';
import { TopBar } from '@/shared/ui/top-bar';
import { SessionRow } from './session-row';

export function SessionList({
  sessions,
  selectedId,
  onSelect,
  onNew,
}: {
  sessions: Session[];
  selectedId: string | null;
  onSelect: (sessionId: string) => void;
  onNew: () => void;
}) {
  return (
    <aside
      aria-label="Sessions"
      className="relative flex w-(--sidebar-width) shrink-0 flex-col bg-sidebar text-sidebar-foreground"
    >
      <TopBar>
        <BrandWordmark className="select-none" />
      </TopBar>
      <div className="px-(--sidebar-inset) pb-2">
        <ListRow
          leading={<SquarePen />}
          title="New session"
          selected={selectedId === null}
          onClick={onNew}
        />
      </div>
      <nav className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-(--sidebar-inset) pb-3">
        {sessions.length === 0 ? (
          <HelperText className="px-2 py-1">No sessions yet.</HelperText>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {sessions.map(session => (
              <li key={session.id} className="min-w-0">
                <SessionRow
                  session={session}
                  isSelected={session.id === selectedId}
                  onSelect={() => onSelect(session.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </nav>
      <footer className="flex h-10 shrink-0 items-center gap-2 px-[calc(var(--sidebar-inset)+0.5rem)]">
        <StatusDot tone="success" />
        <Text size="2xs" tone="muted">
          Connected to the host
        </Text>
      </footer>
      <Separator
        orientation="vertical"
        className="absolute inset-y-0 right-0 bg-sidebar-border"
      />
    </aside>
  );
}
