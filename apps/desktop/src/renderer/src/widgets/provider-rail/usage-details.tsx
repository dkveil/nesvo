import { Heading } from '@/shared/ui/heading';
import { HelperText } from '@/shared/ui/helper-text';
import { List, ListItem } from '@/shared/ui/list';
import { RelativeTime } from '@/shared/ui/relative-time';
import { Text } from '@/shared/ui/text';
import { Hint } from '@/shared/ui/tooltip';
import type { Provider } from '@/entities/session';
import { Progress } from '@/shared/ui/progress';
import {
  formatPercent,
  formatResetTime,
  resetCountdown,
  usageWindowLabel,
  isStaleUsage,
  type UsageState,
  allowanceLevel,
  allowanceTones,
  remainingPercent,
} from './usage-state';

const sourceLabels = {
  'codex-app-server': 'Codex',
  'claude-control': 'Claude Code',
};

const planLabels: Record<string, string> = {
  free: 'Free',
  pro: 'Pro',
  prolite: 'Pro Lite',
  plus: 'Plus',
  max: 'Max',
  team: 'Team',
  edu: 'Edu',
  enterprise: 'Enterprise',
};

const formatPlan = (plan: string) =>
  planLabels[plan.trim().toLowerCase()] ?? plan;

export function UsageDetails({
  provider,
  state,
  connected,
  now,
}: {
  provider: Provider;
  state: UsageState;
  connected: boolean;
  now: number;
}) {
  const { data, loading, error } = state;
  const outdated = isStaleUsage(data, connected, now);
  const usable = !!data && data.status === 'ready' && !error;
  const status = !connected
    ? 'Offline · last observation'
    : error
      ? 'Could not refresh'
      : !data
        ? loading
          ? 'Checking…'
          : 'Unavailable'
        : data.status === 'unauthenticated'
          ? 'Sign-in required'
          : data.status === 'error'
            ? 'Unavailable'
            : data.status === 'unavailable'
              ? 'Not reported'
              : outdated
                ? 'Stale · refresh to verify'
                : null;
  return (
    <section
      aria-label={`${provider} usage`}
      data-provider-usage={provider}
      data-usage-status={error ? 'error' : (data?.status ?? 'unavailable')}
      data-usage-stale={outdated}
      data-usage-source={data?.source ?? undefined}
      className="space-y-2 py-3"
    >
      <header className="flex items-baseline justify-between gap-3">
        <Heading as="h3">
          {provider}
          {data?.account?.plan && (
            <Text tone="muted" weight="normal" className="ml-1.5">
              {formatPlan(data.account.plan)}
            </Text>
          )}
        </Heading>
        {status && (
          <Text size="2xs" tone="muted">
            {status}
          </Text>
        )}
      </header>
      {data?.account?.label && (
        <HelperText className="truncate" title={data.account.label}>
          {data.account.label}
        </HelperText>
      )}
      {usable && data.windows.length > 0 ? (
        <List className="space-y-1.5">
          {data.windows.map(window => {
            return (
              <ListItem
                key={window.id}
                data-usage-window={window.id}
                className="space-y-1"
              >
                <Text
                  as="div"
                  size="xs"
                  className="flex items-baseline justify-between gap-3"
                >
                  <span className="min-w-0 truncate">
                    {usageWindowLabel(window.label)}
                  </span>
                  <Text tabular className="shrink-0">
                    {formatPercent(Math.max(0, 100 - window.usedPercent))} left
                  </Text>
                </Text>
                <Progress
                  role="meter"
                  label={`${provider} ${window.label} used`}
                  value={Math.min(100, window.usedPercent)}
                  tone={
                    allowanceTones[allowanceLevel(remainingPercent(window))]
                  }
                  stale={outdated}
                  aria-valuetext={`${formatPercent(window.usedPercent)} used${outdated ? ', stale observation' : ''}`}
                />
                <Text as="p" size="xs" tone="muted" tabular>
                  {window.resetsAt ? (
                    <Hint label={formatResetTime(window.resetsAt)}>
                      <time
                        tabIndex={0}
                        className="focus-ring rounded-control"
                        dateTime={window.resetsAt}
                      >
                        {resetCountdown(window.resetsAt, now)}
                      </time>
                    </Hint>
                  ) : (
                    'Reset time not reported'
                  )}
                </Text>
              </ListItem>
            );
          })}
        </List>
      ) : (
        <HelperText>
          {loading && !data
            ? 'Fetching reported account limits…'
            : 'No current quota values are available.'}
        </HelperText>
      )}
      {data?.ordinaryUsageAllowed === false && (
        <HelperText>
          The provider reports that ordinary usage is unavailable. Session
          controls remain available.
        </HelperText>
      )}
      {data?.detail && <HelperText breakAnywhere>{data.detail}</HelperText>}
      {data && (
        <Text as="div" size="2xs" tone="muted" className="space-y-1">
          <p className="flex flex-wrap gap-x-1.5">
            <RelativeTime at={data.checkedAt} now={now} prefix="Checked" ago />
            {data.source && (
              <span className="whitespace-nowrap">
                · {sourceLabels[data.source]}
              </span>
            )}
          </p>
          {outdated && <p>Refresh to verify the current allowance.</p>}
        </Text>
      )}
    </section>
  );
}
