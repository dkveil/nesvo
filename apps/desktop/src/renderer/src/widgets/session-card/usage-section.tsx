import { ProviderGlyph, providers, type Provider } from '@/entities/session';
import { IndicatorTooltip } from '@/widgets/provider-rail/indicator-tooltip';
import {
  allowanceLevel,
  allowanceTones,
  formatPercent,
  indicatorStateOf,
  remainingPercent,
  type UsageState,
  type UsageWindow,
} from '@/widgets/provider-rail/usage-state';
import { useUsageClock } from '@/widgets/provider-rail/use-usage-clock';
import { MeterRow, MeterRows } from '@/shared/ui/meter-row';
import { Progress } from '@/shared/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cardRowProps } from './card-row';

type Props = {
  states: Record<Provider, UsageState>;
  connected: boolean;
};

const WEEK_MINUTES = 10_080;

const providerNames: Record<Provider, string> = {
  'Claude Code': 'Claude',
  Codex: 'Codex',
};

const weeklyWindow = (state: UsageState) =>
  state.data?.status === 'ready' && !state.error
    ? state.data.windows
        .filter(window => window.windowMinutes === WEEK_MINUTES)
        .reduce<UsageWindow | undefined>(
          (most, window) =>
            !most || window.usedPercent > most.usedPercent ? window : most,
          undefined,
        )
    : undefined;

export function UsageSection({ states, connected }: Props) {
  const now = useUsageClock();
  const rows = providers.flatMap(provider => {
    const window = weeklyWindow(states[provider]);
    return window
      ? [
          {
            provider,
            window,
            indicator: indicatorStateOf(
              states[provider],
              window,
              connected,
              now,
            ),
          },
        ]
      : [];
  });
  if (rows.length === 0) return null;
  return (
    <MeterRows aria-label="Usage" className="px-1.5 py-2">
      {rows.map(({ provider, window, indicator }) => {
        const left = remainingPercent(window);
        const faded = indicator === 'stale' || indicator === 'offline';
        return (
          <Tooltip key={provider}>
            <TooltipTrigger asChild>
              <MeterRow
                tabIndex={0}
                {...cardRowProps}
                data-usage-row={provider}
                data-usage-state={indicator}
                icon={<ProviderGlyph provider={provider} />}
                label={`${providerNames[provider]} weekly`}
                meter={
                  <Progress
                    role="meter"
                    label={`Weekly ${providerNames[provider]} limit`}
                    value={left}
                    tone={allowanceTones[allowanceLevel(left)]}
                    stale={faded}
                    aria-valuetext={`${formatPercent(left)} left${faded ? ', last observation' : ''}`}
                  />
                }
                value={formatPercent(Math.round(left))}
              />
            </TooltipTrigger>
            <TooltipContent
              panel
              side="left"
              sideOffset={12}
              collisionPadding={12}
            >
              <IndicatorTooltip
                provider={provider}
                state={states[provider]}
                indicator={indicator}
                now={now}
              />
            </TooltipContent>
          </Tooltip>
        );
      })}
    </MeterRows>
  );
}
