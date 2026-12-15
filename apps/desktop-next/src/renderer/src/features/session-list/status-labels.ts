import type { SessionStatus } from '@nesvo/contracts-next';

export const STATUS_LABELS: Record<SessionStatus, string> = {
  running: 'Working',
  stopping: 'Stopping',
  completed: 'Done',
  stopped: 'Stopped',
  failed: 'Failed',
  interrupted: 'Interrupted',
};

export const STATUS_TONE: Record<SessionStatus, string> = {
  running: 'text-foreground',
  stopping: 'text-muted-foreground',
  completed: 'text-muted-foreground',
  stopped: 'text-muted-foreground',
  failed: 'text-error-foreground',
  interrupted: 'text-error-foreground',
};
