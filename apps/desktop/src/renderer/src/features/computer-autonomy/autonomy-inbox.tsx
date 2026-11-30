import { useEffect, useState } from 'react';
import {
  computerAutonomyLevelLabels,
  type AutonomyResolution,
} from '@nesvo/contracts';
import { reviewDate } from '@/entities/review';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { ListRow } from '@/shared/ui/list-row';
import { SectionLabel } from '@/shared/ui/section-label';
import type { ComputerAutonomyController } from './use-computer-autonomy';

type AutonomyInboxProps = {
  controller: ComputerAutonomyController;
  computers: { id: string; name: string }[];
  sessions: { id: string; hostId: string; title: string }[];
  history: boolean;
  onHistory: () => void;
  onSession: (hostId: string, sessionId: string) => void;
};

type Row = AutonomyResolution & { hostId: string };
type Group = {
  key: string;
  hostId: string;
  sessionId: string | null;
  rows: Row[];
};

export function AutonomyInbox({
  controller,
  computers,
  sessions,
  history,
  onHistory,
  onSession,
}: AutonomyInboxProps) {
  const [rows, setRows] = useState<Row[]>([]);
  const [opened, setOpened] = useState<string | null>(null);
  const { execute, supported, resolutions, view } = controller;
  const live = computers.filter(computer => supported(computer.id));
  const liveKey = live.map(computer => computer.id).join('|');
  useEffect(() => {
    if (!history) return;
    let current = true;
    void Promise.all(
      (liveKey ? liveKey.split('|') : []).map(hostId =>
        execute(hostId, { action: 'history', limit: 100 }).then(
          result => (result.history ?? []).map(item => ({ ...item, hostId })),
          (): Row[] => [],
        ),
      ),
    ).then(lists => {
      if (current)
        setRows(
          lists
            .flat()
            .sort((left, right) =>
              right.createdAt.localeCompare(left.createdAt),
            ),
        );
    });
    return () => {
      current = false;
    };
  }, [history, liveKey, resolutions, execute]);
  const count = (key: 'resolvedToday' | 'notDeliveredToday') =>
    live.reduce(
      (total, computer) => total + (view(computer.id)?.autonomy[key] ?? 0),
      0,
    );
  const today = count('resolvedToday');
  const undelivered = count('notDeliveredToday');
  if (!history)
    return today || undelivered ? (
      <div
        className="px-2 pb-2"
        data-autonomy-undelivered={undelivered ? '' : undefined}
      >
        <Button
          variant="link"
          size="inline"
          className="text-xs font-normal text-muted-foreground"
          onClick={onHistory}
        >
          {[
            today &&
              `${today} ${today === 1 ? 'decision' : 'decisions'} resolved automatically today`,
            undelivered && `${undelivered} not delivered`,
          ]
            .filter(Boolean)
            .join(', ')}
        </Button>
      </div>
    ) : null;
  if (!rows.length) return null;
  const groups: Group[] = [];
  for (const row of rows) {
    const key = `${row.hostId}/${row.sessionId ?? ''}`;
    const group = groups.find(item => item.key === key);
    if (group) group.rows.push(row);
    else
      groups.push({
        key,
        hostId: row.hostId,
        sessionId: row.sessionId,
        rows: [row],
      });
  }
  return (
    <section
      aria-label="Resolved automatically"
      data-autonomy-history
      className="mb-2"
    >
      <SectionLabel inset count={rows.length}>
        Resolved automatically
      </SectionLabel>
      {groups.map(group => {
        const session = sessions.find(
          item => item.id === group.sessionId && item.hostId === group.hostId,
        );
        const computer = computers.find(item => item.id === group.hostId);
        const where = group.sessionId
          ? (session?.title ?? 'Removed session')
          : 'This computer';
        return (
          <Disclosure
            key={group.key}
            title={
              computers.length > 1 && computer
                ? `${where} · ${computer.name}`
                : where
            }
            meta={group.rows.length}
            contentClassName="pl-5"
          >
            {group.rows.map(row => {
              const failed = row.status === 'failed';
              const more = [
                row.more,
                !failed && row.detail,
                row.undo && `Undo in ${row.undo}`,
              ]
                .filter(Boolean)
                .join('\n');
              const open = opened === row.id;
              return (
                <div key={row.id}>
                  <ListRow
                    className="font-normal"
                    aria-expanded={more ? open : undefined}
                    onClick={
                      more ? () => setOpened(open ? null : row.id) : undefined
                    }
                    title={row.summary}
                    trailing={
                      <>
                        <span
                          className={
                            failed
                              ? 'text-error-foreground'
                              : row.level === 'full'
                                ? 'text-warning-foreground'
                                : undefined
                          }
                        >
                          {failed
                            ? 'Not delivered'
                            : computerAutonomyLevelLabels[row.level]}
                        </span>
                        <span>{reviewDate(row.createdAt)}</span>
                      </>
                    }
                  />
                  {failed && row.detail && (
                    <p className="px-2 pb-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {row.detail}
                    </p>
                  )}
                  {open && (
                    <p className="px-2 pb-1 text-xs whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
                      {more}
                    </p>
                  )}
                </div>
              );
            })}
            {session && (
              <div className="px-2 pt-1">
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => onSession(group.hostId, session.id)}
                >
                  Open session
                </Button>
              </div>
            )}
          </Disclosure>
        );
      })}
    </section>
  );
}
