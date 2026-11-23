import { useEffect, useState } from 'react';
import {
  autonomyCategories,
  autonomyScopeLabels,
  computerAutonomyLevelLabels,
  type AutonomyResolution,
} from '@nesvo/contracts';
import { reviewDate } from '@/entities/review';
import { DecisionRow } from '@/entities/review/decision-row';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { SectionLabel } from '@/shared/ui/section-label';
import type { ComputerAutonomyController } from './use-computer-autonomy';

type AutonomyInboxProps = {
  controller: ComputerAutonomyController;
  computers: { id: string; name: string }[];
  history: boolean;
  onHistory: () => void;
  onSession: (hostId: string, sessionId: string) => void;
};

type Row = AutonomyResolution & { hostId: string };

export function AutonomyInbox({
  controller,
  computers,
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
        execute(hostId, { action: 'history', limit: 50 }).then(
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
  const today = live.reduce(
    (total, computer) =>
      total + (view(computer.id)?.autonomy.resolvedToday ?? 0),
    0,
  );
  if (!history)
    return today ? (
      <div className="px-2 pb-2">
        <Button
          variant="link"
          size="inline"
          className="text-xs font-normal text-muted-foreground"
          onClick={onHistory}
        >
          {today} {today === 1 ? 'decision' : 'decisions'} resolved
          automatically today
        </Button>
      </div>
    ) : null;
  if (!rows.length) return null;
  return (
    <section
      aria-label="Resolved automatically"
      data-autonomy-history
      className="mb-2"
    >
      <SectionLabel count={rows.length}>Resolved automatically</SectionLabel>
      {rows.map(row => {
        const category = autonomyCategories.find(
          item => item.id === row.category,
        );
        const computer = computers.find(item => item.id === row.hostId);
        return (
          <DecisionRow
            key={`${row.hostId}/${row.id}`}
            heading={
              <>
                <span className="shrink-0 text-muted-foreground">
                  {category?.label ?? row.category}
                </span>
                <span className="min-w-0 truncate font-medium">
                  {row.summary}
                </span>
                <Badge
                  appearance="outline"
                  tone={
                    row.status === 'failed'
                      ? 'error'
                      : row.level === 'full'
                        ? 'warning'
                        : 'info'
                  }
                >
                  {row.status === 'failed'
                    ? 'Not delivered'
                    : computerAutonomyLevelLabels[row.level]}
                </Badge>
              </>
            }
            details={
              <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                {row.answer} · Level from{' '}
                {autonomyScopeLabels[row.scope.kind].toLowerCase()}
                {computers.length > 1 && computer
                  ? ` · ${computer.name}`
                  : ''}{' '}
                · {reviewDate(row.createdAt)}
                {row.undo ? ` · Undo in ${row.undo}` : ''}
                {row.detail ? ` · ${row.detail}` : ''}
              </p>
            }
          >
            {row.sessionId && (
              <div data-inbox-actions>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => onSession(row.hostId, row.sessionId!)}
                >
                  Open session
                </Button>
              </div>
            )}
          </DecisionRow>
        );
      })}
    </section>
  );
}
