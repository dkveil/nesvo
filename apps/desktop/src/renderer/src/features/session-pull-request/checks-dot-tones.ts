import type { Tone } from '@/entities/status/tone';
import type { PullRequestSummary } from '@nesvo/contracts';

export const checksDotTones: Record<PullRequestSummary['checks'], Tone> = {
  none: 'neutral',
  pending: 'warning',
  passing: 'success',
  failing: 'error',
};
