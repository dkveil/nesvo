import type { Provider } from '@/entities/session';
import { formatRelativeTime } from '@/shared/lib/relative-time';
import { RelativeTime } from '@/shared/ui/relative-time';
import { Text } from '@/shared/ui/text';
import {
  formatPercent,
  usageWindowLabel,
  remainingPercent,
  type IndicatorState,
  type UsageState,
} from './usage-state';

type Props = {
  provider: Provider;
  state: UsageState;
  indicator: IndicatorState;
  now: number;
};

const stateLabels: Record<IndicatorState, string> = {
  current: 'Current observation',
  stale: 'Stale · refresh to verify',
  offline: 'Offline · last observation',
  unavailable: 'Limits unavailable',
  checking: 'Checking limits…',
};

export function IndicatorTooltip({ provider, state, indicator, now }: Props) {
  const windows =
    state.data?.status === 'ready' && !state.error ? state.data.windows : [];
  const checked = state.data
    ? formatRelativeTime(state.data.checkedAt, now)
    : '';
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-4">
        <Text weight="medium">{provider}</Text>
        <Text tone="muted">{stateLabels[indicator]}</Text>
      </div>
      {windows.map(window => (
        <Text
          key={window.id}
          as="div"
          tabular
          className="flex items-baseline justify-between gap-4"
        >
          <Text tone="muted" className="min-w-0 truncate">
            {usageWindowLabel(window.label)}
          </Text>
          <span className="shrink-0">
            {formatPercent(remainingPercent(window))} left
            {window.resetsAt && (
              <Text tone="muted">
                {' · '}
                {Date.parse(window.resetsAt) > now ? (
                  <RelativeTime
                    at={window.resetsAt}
                    now={now}
                    countdown
                    hint={false}
                    prefix="Resets"
                  />
                ) : (
                  'Reported reset passed'
                )}
              </Text>
            )}
          </span>
        </Text>
      ))}
      {!windows.length && (
        <Text as="p" tone="muted">
          {state.data?.detail ?? 'No quota values are reported right now.'}
        </Text>
      )}
      {checked && (
        <Text as="p" tone="subtle">
          {checked === 'now' ? 'Checked just now' : `Checked ${checked} ago`}
        </Text>
      )}
    </div>
  );
}
