import { StatusIcon, type StatusKind } from '@/entities/status';
import type { Tone } from '@/entities/status/tone';
import {
  runSummary,
  runTones,
  type ScheduledJobRun,
} from '@/entities/scheduled-job';
import { Text } from '@/shared/ui/text';

const runStatusKinds: Record<ScheduledJobRun['status'], StatusKind> = {
  starting: 'running',
  running: 'running',
  completed: 'success',
  failed: 'error',
  stopped: 'idle',
  interrupted: 'idle',
  skipped: 'idle',
  unavailable: 'warning',
};

const textTones: Record<Tone, 'muted' | Exclude<Tone, 'neutral'>> = {
  neutral: 'muted',
  info: 'info',
  success: 'success',
  warning: 'warning',
  error: 'error',
};

export function RunStatus({ run }: { run: ScheduledJobRun }) {
  return (
    <Text
      size="ui"
      weight="medium"
      tone={textTones[runTones[run.status]]}
      className="inline-flex max-w-full min-w-0 items-center gap-1.5"
    >
      <StatusIcon status={runStatusKinds[run.status]} />
      <span className="truncate">{runSummary(run)}</span>
    </Text>
  );
}
