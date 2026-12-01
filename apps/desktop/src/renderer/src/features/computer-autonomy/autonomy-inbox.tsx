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
import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';

type AutonomyInboxProps = {
  controller: ComputerAutonomyController;
  computers: { id: string; name: string }[];
  sessions: { id: string; hostId: string; title: string }[];
  history: boolean;
  onHistory: () => void;
  onSession: (hostId: string, sessionId: string) => void;
};

export type AutonomyInboxRow = AutonomyResolution & { hostId: string };
type Row = AutonomyInboxRow;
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
  return (
    <AutonomyInboxView
      computers={computers}
      sessions={sessions}
      history={history}
      today={count('resolvedToday')}
      undelivered={count('notDeliveredToday')}
      rows={rows}
      onHistory={onHistory}
      onSession={onSession}
    />
  );
}

type AutonomyInboxViewProps = Omit<AutonomyInboxProps, 'controller'> & {
  today: number;
  undelivered: number;
  rows: Row[];
};

export function AutonomyInboxView({
  computers,
  sessions,
  history,
  today,
  undelivered,
  rows,
  onHistory,
  onSession,
}: AutonomyInboxViewProps) {
  const [opened, setOpened] = useState<string | null>(null);
  if (!history)
    return today || undelivered ? (
      <Text
        as="div"
        size="xs"
        className="px-2 pb-2"
        data-autonomy-undelivered={undelivered ? '' : undefined}
      >
        <Button variant="quiet" size="inline" onClick={onHistory}>
          {[
            today &&
              `${today} ${today === 1 ? 'decision' : 'decisions'} resolved automatically today`,
            undelivered && `${undelivered} not delivered`,
          ]
            .filter(Boolean)
            .join(', ')}
        </Button>
      </Text>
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
                    aria-expanded={more ? open : undefined}
                    onClick={
                      more ? () => setOpened(open ? null : row.id) : undefined
                    }
                    title={row.summary}
                    trailing={
                      <>
                        <Text
                          tone={
                            failed
                              ? 'error'
                              : row.level === 'full'
                                ? 'warning'
                                : undefined
                          }
                        >
                          {failed
                            ? 'Not delivered'
                            : computerAutonomyLevelLabels[row.level]}
                        </Text>
                        <span>{reviewDate(row.createdAt)}</span>
                      </>
                    }
                  />
                  {failed && row.detail && (
                    <HelperText breakAnywhere className="px-2 pb-1">
                      {row.detail}
                    </HelperText>
                  )}
                  {open && (
                    <HelperText
                      breakAnywhere
                      className="px-2 pb-1 whitespace-pre-wrap"
                    >
                      {more}
                    </HelperText>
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
