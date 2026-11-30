import { useState } from 'react';
import type {
  AssistantChange,
  AssistantChangeRefusal,
  AssistantUndoResult,
} from '@nesvo/contracts';
import {
  CalendarClock,
  Lightbulb,
  Terminal,
  Undo2,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/status-message';

const kindIcons: Record<AssistantChange['kind'], LucideIcon> = {
  step: Terminal,
  workflow: Workflow,
  automation: CalendarClock,
  lesson: Lightbulb,
  'gate-rule': Lightbulb,
  decision: Lightbulb,
  'project-profile': Terminal,
};

const kindLabels: Record<AssistantChange['kind'], string> = {
  step: 'step',
  workflow: 'workflow',
  automation: 'automation',
  lesson: 'lesson',
  'gate-rule': 'gate rule',
  decision: 'decision precedent',
  'project-profile': 'Project profile',
};

const opLabels: Record<AssistantChange['op'], string> = {
  create: 'Added',
  update: 'Updated',
  delete: 'Removed',
};

const reasonLabels: Record<AssistantChangeRefusal['reason'], string> = {
  invalid: 'Refused: the change is invalid',
  conflict: 'Refused: the file changed meanwhile',
  unsafe: 'Refused: an external action needs a human step first',
  unavailable: 'Refused: not available on this computer',
};

const changeName = (change: AssistantChange) =>
  change.target.type === 'definition'
    ? change.target.name
    : change.summary.split('\n')[0]!;

type ChangeProps = {
  change: AssistantChange;
  onUndo: (change: AssistantChange) => Promise<AssistantUndoResult>;
  onOpen?: (change: AssistantChange) => void;
};

export function ChangeCard({ change, onUndo, onOpen }: ChangeProps) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const Icon = kindIcons[change.kind];
  const undone = change.status === 'undone';
  const undo = async () => {
    setBusy(true);
    setNote('');
    try {
      const result = await onUndo(change);
      if (result.status === 'conflict') setNote(result.message);
      else if (result.status === 'refused')
        setNote(result.issues.map(issue => issue.message).join(' '));
    } catch (error) {
      setNote(errorDetail(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      data-assistant-change={change.changeId}
      data-assistant-change-status={change.status}
      className={cn(
        'flex min-w-0 items-start gap-2.5 rounded-surface border px-2.5 py-2',
        undone && 'opacity-50',
      )}
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-control bg-accent text-muted-foreground">
        <Icon className="size-3.5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex min-w-0 items-center gap-1.5 text-xs">
          <span className="shrink-0 text-muted-foreground">
            {undone ? 'Undone' : opLabels[change.op]} {kindLabels[change.kind]}
          </span>
          {onOpen && !undone ? (
            <Button
              type="button"
              variant="link"
              size="xs"
              className="min-w-0 px-0 font-mono text-foreground"
              onClick={() => onOpen(change)}
            >
              <span className="truncate">{changeName(change)}</span>
            </Button>
          ) : (
            <span className="min-w-0 truncate font-mono font-medium">
              {changeName(change)}
            </span>
          )}
        </div>
        <p className="text-2xs leading-4 text-muted-foreground [overflow-wrap:anywhere]">
          {change.summary}
        </p>
        {note && <StatusMessage tone="error">{note}</StatusMessage>}
      </div>
      {!undone && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="shrink-0 text-muted-foreground"
          disabled={busy}
          aria-label={`Undo: ${change.summary}`}
          onClick={() => void undo()}
        >
          <Undo2 />
          {busy ? 'Undoing…' : 'Undo'}
        </Button>
      )}
    </div>
  );
}

export const RefusalCard = ({
  refusal,
}: {
  refusal: AssistantChangeRefusal;
}) => (
  <StatusMessage
    variant="notice"
    tone="warning"
    title={reasonLabels[refusal.reason]}
    data-assistant-refusal
  >
    {refusal.summary && <div>{refusal.summary}</div>}
    {refusal.issues.slice(0, 3).map((issue, index) => (
      <div key={index}>{issue.message}</div>
    ))}
  </StatusMessage>
);
