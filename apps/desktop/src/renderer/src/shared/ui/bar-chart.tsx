import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import { Figure } from './figure';
import { Text } from './text';
import { Hint } from './tooltip';

export type BarChartBar = {
  key: string;
  value?: number | null;
  label?: string;
  tick?: string;
};

type BarChartProps = Omit<ComponentProps<typeof Figure>, 'children'> & {
  title: string;
  bars: BarChartBar[];
  formatValue: (value: number) => string;
};

const markWidth = 'w-full max-w-6';

function BarMark({ value, max }: { value?: number | null; max: number }) {
  if (value === undefined)
    return (
      <span
        className={cn(markWidth, 'h-0.5 rounded-full bg-track opacity-50')}
      />
    );
  if (value === null)
    return (
      <span
        className={cn(
          markWidth,
          'border-t-2 border-dashed border-muted-foreground/70',
        )}
      />
    );
  if (value <= 0 || max === 0)
    return <span className={cn(markWidth, 'h-0.5 rounded-full bg-track')} />;
  return (
    <span
      className={cn(
        markWidth,
        'rounded-t-sm bg-muted-foreground transition-colors duration-fast group-hover/bar:bg-foreground',
      )}
      style={{ height: `max(2px, ${(value / max) * 100}%)` }}
    />
  );
}

export function BarChart({
  title,
  bars,
  formatValue,
  className,
  ...props
}: BarChartProps) {
  const max = Math.max(0, ...bars.map(bar => bar.value ?? 0));
  const axis = max > 0 ? [max, max / 2, 0] : [0];
  const sparseTicks = bars.some(bar => !bar.tick);
  return (
    <Figure className={cn('gap-1.5', className)} {...props}>
      <Text aria-hidden="true" as="div" size="2xs" tone="muted">
        {title}
      </Text>
      <div
        className="grid gap-x-3 gap-y-2"
        style={{ gridTemplateColumns: 'max-content minmax(0, 1fr)' }}
      >
        <Text
          aria-hidden="true"
          as="div"
          size="2xs"
          tone="muted"
          tabular
          className="flex h-28 flex-col justify-between"
        >
          {axis.map(amount => (
            <span key={amount}>{formatValue(amount)}</span>
          ))}
        </Text>
        <div className="relative flex h-28 items-end gap-1 border-y">
          {max > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed"
            />
          )}
          {bars.map(bar =>
            bar.label ? (
              <Hint key={bar.key} label={bar.label}>
                <div
                  tabIndex={0}
                  aria-label={bar.label}
                  className="group/bar focus-ring flex h-full min-w-0 flex-1 items-end justify-center rounded-sm transition-colors duration-fast hover:bg-accent"
                >
                  <BarMark value={bar.value} max={max} />
                </div>
              </Hint>
            ) : (
              <div
                key={bar.key}
                aria-hidden="true"
                className="flex h-full min-w-0 flex-1 items-end justify-center"
              >
                <BarMark value={bar.value} max={max} />
              </div>
            ),
          )}
        </div>
        <div aria-hidden="true" className="col-start-2 flex gap-1">
          {bars.map(bar => (
            <Text
              key={bar.key}
              size="2xs"
              tone="muted"
              className={cn(
                'min-w-0 flex-1 overflow-visible whitespace-nowrap',
                sparseTicks ? 'text-left' : 'text-center',
              )}
            >
              {bar.tick}
            </Text>
          ))}
        </div>
      </div>
    </Figure>
  );
}
