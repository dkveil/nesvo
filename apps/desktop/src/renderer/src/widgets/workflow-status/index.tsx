import { toneText } from '@/entities/status/tone';
import { Workflow } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import {
  runStatusLabel,
  runStatusTones,
  type WorkflowRun,
} from '@/entities/workflow';
import { Chip } from '@/shared/ui/chip';
import { Hint } from '@/shared/ui/tooltip';

type Props = {
  run: WorkflowRun;
  open: boolean;
  onToggle: (trigger: HTMLButtonElement) => void;
};

export function WorkflowStatus({ run, open, onToggle }: Props) {
  const label = runStatusLabel(run.status);
  return (
    <Hint label={`Workflow ${run.workflow.name} · ${label}`}>
      <Chip
        data-workflow-status={run.status}
        data-session-card-trigger
        aria-label={`Workflow ${run.workflow.name}: ${label}`}
        pressed={open}
        aria-controls={open ? 'session-card' : undefined}
        icon={<Workflow aria-hidden="true" />}
        onClick={event => onToggle(event.currentTarget)}
        className={cn('font-medium', toneText[runStatusTones[run.status]])}
      >
        <span className="hidden sm:inline">{label}</span>
      </Chip>
    </Hint>
  );
}
