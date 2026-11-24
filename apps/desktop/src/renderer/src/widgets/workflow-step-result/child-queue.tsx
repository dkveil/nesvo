import type { ComponentProps } from 'react';
import type { WorkflowChildItem, WorkflowChildReport } from '@nesvo/contracts';
import { hostKey } from '@/shared/lib/host-key';
import { ListRow } from '@/shared/ui/list-row';
import { SectionLabel } from '@/shared/ui/section-label';
import { StatusDot } from '@/shared/ui/status-dot';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

type Tone = NonNullable<ComponentProps<typeof StatusDot>['tone']>;

const states = {
  waiting: 'Waiting',
  starting: 'Starting',
  running: 'Running',
  finished: 'Finished',
};
const statuses: Record<
  WorkflowChildReport['status'],
  { label: string; tone: Tone }
> = {
  passed: { label: 'Passed', tone: 'success' },
  failed: { label: 'Failed', tone: 'error' },
  rejected: { label: 'Rejected', tone: 'error' },
  'needs-attention': { label: 'Needs attention', tone: 'warning' },
  stopped: { label: 'Stopped', tone: 'neutral' },
  interrupted: { label: 'Interrupted', tone: 'warning' },
  skipped: { label: 'Skipped', tone: 'neutral' },
};

type Props = {
  items: WorkflowChildItem[];
  hostId: string;
  onSession: (key: string) => void;
};

export function ChildQueue({ items, hostId, onSession }: Props) {
  return (
    <section aria-label="Child sessions" className="space-y-1">
      <SectionLabel className="px-0" count={items.length}>
        Child sessions
      </SectionLabel>
      <ul className="-mx-2">
        {items.map(({ index, title, sessionId, state, reason, report }) => {
          const status = report ? statuses[report.status] : null;
          const settled =
            report?.status === 'passed' || report?.status === 'skipped';
          const detail = settled ? report?.summary : null;
          const note = report ? (settled ? null : report.summary) : reason;
          const row = (
            <ListRow
              title={title}
              size="sm"
              leading={
                <StatusDot
                  tone={status?.tone ?? 'neutral'}
                  variant={
                    status
                      ? 'solid'
                      : state === 'running'
                        ? 'spinner'
                        : 'hollow'
                  }
                />
              }
              trailing={status?.label ?? states[state]}
              onClick={
                sessionId
                  ? () => onSession(hostKey(sessionId, hostId))
                  : undefined
              }
            />
          );
          return (
            <li key={index}>
              {detail ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>{row}</div>
                  </TooltipTrigger>
                  <TooltipContent variant="panel" side="left" align="start">
                    <span className="line-clamp-6 whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {detail}
                    </span>
                  </TooltipContent>
                </Tooltip>
              ) : (
                row
              )}
              {note && (
                <p className="line-clamp-3 px-2 pb-1 text-2xs leading-4 text-muted-foreground [overflow-wrap:anywhere]">
                  {note}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
