import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type IndicatorProps = ComponentProps<'span'> & {
  indicator: ReactNode;
  bottom?: boolean;
};

export function Indicator({
  indicator,
  bottom = false,
  className,
  children,
  ...props
}: IndicatorProps) {
  return (
    <span
      data-slot="indicator"
      className={cn('relative inline-flex shrink-0', className)}
      {...props}
    >
      {children}
      {indicator && (
        <span
          className={cn(
            'pointer-events-none absolute -right-0.5 flex',
            bottom ? '-bottom-0.5' : '-top-0.5',
          )}
        >
          {indicator}
        </span>
      )}
    </span>
  );
}
