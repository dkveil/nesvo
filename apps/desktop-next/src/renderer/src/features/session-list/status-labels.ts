import type { SessionStatus } from '@nesvo/contracts-next';
import type { Tone } from '@/shared/lib/tone';
import type { StatusDotVariant } from '@/shared/ui/status-dot';

export const STATUS_LABELS: Record<SessionStatus, string> = {
  running: 'Working',
  stopping: 'Stopping',
  completed: 'Done',
  stopped: 'Stopped',
  failed: 'Failed',
  interrupted: 'Interrupted',
};

type StatusIndicator = { tone: Tone; variant: StatusDotVariant };

const NEEDS_YOU: StatusIndicator = { tone: 'warning', variant: 'solid' };

const STATUS_INDICATORS: Record<SessionStatus, StatusIndicator> = {
  running: { tone: 'info', variant: 'spinner' },
  stopping: { tone: 'info', variant: 'spinner' },
  completed: { tone: 'success', variant: 'solid' },
  stopped: { tone: 'neutral', variant: 'solid' },
  failed: { tone: 'error', variant: 'solid' },
  interrupted: { tone: 'error', variant: 'solid' },
};

export const statusIndicator = (
  status: SessionStatus,
  isAwaitingApproval: boolean,
) => (isAwaitingApproval ? NEEDS_YOU : STATUS_INDICATORS[status]);
