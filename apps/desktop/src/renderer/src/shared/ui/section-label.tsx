import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type SectionLabelProps = ComponentProps<'div'> & {
  as?: 'h2' | 'h3' | 'h4' | 'p';
  action?: ReactNode;
  count?: number;
  emphasis?: boolean;
  inset?: boolean;
};

export function SectionLabel({
  as: Heading = 'h3',
  action,
  count,
  emphasis = false,
  inset = false,
  id,
  className,
  children,
  ...props
}: SectionLabelProps) {
  return (
    <div
      data-slot="section-label"
      className={cn(
        'flex min-h-6 min-w-0 items-center justify-between gap-2',
        inset && 'px-2',
        className,
      )}
      {...props}
    >
      <Heading
        id={id}
        className={cn(
          'flex min-w-0 items-center gap-1.5 font-medium [overflow-wrap:anywhere]',
          emphasis
            ? 'text-ui text-foreground'
            : 'text-2xs text-muted-foreground',
        )}
      >
        {children}
        {count != null && (
          <span className="text-micro text-muted-foreground/80 tabular-nums">
            {count}
          </span>
        )}
      </Heading>
      {action && (
        <div className="flex shrink-0 items-center gap-0.5">{action}</div>
      )}
    </div>
  );
}
