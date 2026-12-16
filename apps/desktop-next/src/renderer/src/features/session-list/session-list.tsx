import type { Session } from '@nesvo/contracts-next';
import { PlusIcon, ShieldAlertIcon } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';
import { STATUS_LABELS, STATUS_TONE } from './status-labels';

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
      className="flex w-64 shrink-0 flex-col border-r bg-sidebar"
    >
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <span className="text-sm font-semibold">Nesvo Next</span>
        <Button variant="ghost" size="sm" onClick={onNew}>
          <PlusIcon />
          New session
        </Button>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 pb-2">
        {sessions.length === 0 ? (
          <p className="px-2 py-3 text-xs text-muted-foreground">
            No sessions yet.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {sessions.map(session => (
              <li key={session.id}>
                <button
                  type="button"
                  aria-current={session.id === selectedId ? 'page' : undefined}
                  onClick={() => onSelect(session.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
                    session.id === selectedId && 'bg-accent',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    {session.mode === 'full-access' ? (
                      <ShieldAlertIcon
                        role="img"
                        aria-label="Full access"
                        className="size-3.5 shrink-0 text-error-foreground"
                      />
                    ) : null}
                    <span className="truncate">{session.title}</span>
                  </span>
                  <span
                    data-status={session.status}
                    data-awaiting-approval={
                      session.awaitingApproval || undefined
                    }
                    className={cn(
                      'shrink-0 text-xs',
                      session.awaitingApproval
                        ? 'font-medium text-foreground'
                        : STATUS_TONE[session.status],
                    )}
                  >
                    {session.awaitingApproval
                      ? 'Needs you'
                      : STATUS_LABELS[session.status]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">
        Connected to the host
      </p>
    </aside>
  );
}
