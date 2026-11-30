import type { Provider } from '@/entities/session';
import type { UsageState } from '@/widgets/provider-rail/usage-state';
import type { FixtureClock } from './fixture-clock';

export type UsageKind =
  | 'current-high'
  | 'current-medium'
  | 'current-low'
  | 'stale'
  | 'unavailable'
  | 'unauthenticated'
  | 'error'
  | 'checking';

const usedPercents = {
  'current-high': 22,
  'current-medium': 64,
  'current-low': 91,
  stale: 40,
} as const;

export const buildUsageState = (
  clock: FixtureClock,
  provider: Provider,
  kind: UsageKind,
): UsageState => {
  if (kind === 'checking') return { loading: true, error: false };
  const ready = kind in usedPercents;
  const used = ready ? usedPercents[kind as keyof typeof usedPercents] : 0;
  return {
    loading: false,
    error: kind === 'error',
    data: {
      provider,
      status: ready
        ? 'ready'
        : kind === 'unauthenticated'
          ? 'unauthenticated'
          : kind === 'error'
            ? 'error'
            : 'unavailable',
      hostDiskFreeMiB: 48_200,
      account: ready
        ? {
            label: provider === 'Codex' ? 'dev@atlas.dev' : 'work@atlas.dev',
            plan: provider === 'Codex' ? 'Pro' : 'Max',
          }
        : null,
      windows: ready
        ? [
            {
              id: 'five-hour',
              label: '5-hour limit',
              usedPercent: used,
              resetsAt: clock.minutesAhead(95),
              windowMinutes: 300,
            },
            {
              id: 'weekly',
              label: 'Weekly limit',
              usedPercent: Math.round(used / 2),
              resetsAt: clock.minutesAhead(3 * 24 * 60),
              windowMinutes: 10_080,
            },
          ]
        : [],
      checkedAt: kind === 'stale' ? clock.minutesAgo(45) : clock.minutesAgo(1),
      source: provider === 'Codex' ? 'codex-app-server' : 'claude-control',
      ordinaryUsageAllowed: ready ? true : null,
      detail:
        kind === 'error'
          ? 'The usage request timed out.'
          : kind === 'unauthenticated'
            ? 'Sign in to read usage.'
            : null,
    },
  };
};

export const usageStates = (
  clock: FixtureClock,
  claude: UsageKind,
  codex: UsageKind,
): Record<Provider, UsageState> => ({
  'Claude Code': buildUsageState(clock, 'Claude Code', claude),
  Codex: buildUsageState(clock, 'Codex', codex),
});
