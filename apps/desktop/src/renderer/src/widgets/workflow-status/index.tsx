import { Workflow } from 'lucide-react';
import {
  runStatusLabel,
  runStatusTones,
  type WorkflowRun,
} from '@/entities/workflow';
import { Chip } from '@/shared/ui/chip';
import { Hint } from '@/shared/ui/tooltip';
import { Text } from '@/shared/ui/text';

type Props = {
  run: WorkflowRun;
  open: boolean;
  onToggle: (trigger: HTMLButtonElement) => void;
};

export function WorkflowStatus({ run, open, onToggle }: Props) {
  const label = runStatusLabel(run.status);
  const tone = runStatusTones[run.status];
  const statusTone = tone === 'neutral' ? 'muted' : tone;
  return (
    <Hint label={`Workflow ${run.workflow.name} · ${label}`}>
      <Chip
        data-workflow-status={run.status}
        data-session-card-trigger
        aria-label={`Workflow ${run.workflow.name}: ${label}`}
        pressed={open}
        aria-controls={open ? 'session-card' : undefined}
        icon={
          <Text tone={statusTone} className="flex">
            <Workflow aria-hidden="true" />
          </Text>
        }
        onClick={event => onToggle(event.currentTarget)}
      >
        <Text weight="medium" tone={statusTone} className="hidden sm:inline">
          {label}
        </Text>
      </Chip>
    </Hint>
  );
}
