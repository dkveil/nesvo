import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Text } from './text';

type StatProps = Omit<ComponentProps<'div'>, 'children'> & {
  value: ReactNode;
  detail?: ReactNode;
};

export function Stat({ value, detail, className, ...props }: StatProps) {
  return (
    <div
      data-slot="stat"
      className={cn('flex flex-wrap items-baseline gap-x-3', className)}
      {...props}
    >
      <span className="text-display font-semibold tracking-tight tabular-nums">
        {value}
      </span>
      {detail && (
        <Text size="xs" tone="muted">
          {detail}
        </Text>
      )}
    </div>
  );
}
