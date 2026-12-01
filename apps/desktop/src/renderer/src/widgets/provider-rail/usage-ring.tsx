import { ProviderGlyph, type Provider } from '@/entities/session';
import { Indicator } from '@/shared/ui/indicator';
import { MeterRing } from '@/shared/ui/meter-ring';
import { StatusDot } from '@/shared/ui/status-dot';
import { Text } from '@/shared/ui/text';
import type { AllowanceLevel, IndicatorState } from './usage-state';

type Props = {
  provider: Provider;
  remaining: number | null;
  level: AllowanceLevel | null;
  state: IndicatorState;
};

const levelTones = {
  high: 'success',
  medium: 'warning',
  low: 'error',
} as const satisfies Record<AllowanceLevel, string>;

export function UsageRing({ provider, remaining, level, state }: Props) {
  const ring = (
    <Text
      tone={state === 'offline' || !level ? 'muted' : levelTones[level]}
      className="flex"
    >
      <MeterRing
        value={remaining}
        stale={state === 'stale'}
        pending={state === 'checking'}
      >
        <Text tone={state === 'current' ? 'default' : 'muted'} className="flex">
          <ProviderGlyph provider={provider} className="size-3.5" />
        </Text>
      </MeterRing>
    </Text>
  );
  if (state !== 'offline' && state !== 'stale') return ring;
  return (
    <Indicator
      bottom
      indicator={
        <StatusDot
          tone={state === 'offline' ? 'neutral' : 'warning'}
          ringClassName="border-sidebar"
        />
      }
    >
      {ring}
    </Indicator>
  );
}
