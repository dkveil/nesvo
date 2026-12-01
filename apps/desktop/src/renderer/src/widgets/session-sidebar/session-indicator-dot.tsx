import { StatusDot } from '@/shared/ui/status-dot';
import { Text } from '@/shared/ui/text';
import { indicatorDots, type SessionIndicator } from './session-indicator';

export function SessionIndicatorDot({
  indicator,
}: {
  indicator: SessionIndicator;
}) {
  const { tone, variant } = indicatorDots[indicator.state];
  return (
    <StatusDot
      size="md"
      tone={tone}
      variant={variant}
      data-state-kind={indicator.state}
    />
  );
}

export function SessionStatusTooltip({
  indicator,
  lifecycle,
}: {
  indicator: SessionIndicator;
  lifecycle: string[];
}) {
  return (
    <span data-session-lifecycle="" className="flex flex-col gap-0.5">
      <Text weight="medium">{indicator.label}</Text>
      {lifecycle.map(line => (
        <Text key={line} tone="muted" tabular>
          {line}
        </Text>
      ))}
    </span>
  );
}
