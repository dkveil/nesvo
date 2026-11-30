import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'error';

type BadgeProps = ComponentProps<'span'> & {
  tone?: BadgeTone;
  appearance?: 'soft' | 'outline';
  size?: 'xs' | 'sm';
  count?: number;
  emphasis?: 'strong' | 'muted';
};

const softTones: Record<BadgeTone, string> = {
  neutral: 'bg-highlight text-secondary-foreground',
  info: 'bg-info-foreground/12 text-info-foreground',
  success: 'bg-success-foreground/12 text-success-foreground',
  warning: 'bg-warning-foreground/14 text-warning-foreground',
  error: 'bg-error-foreground/12 text-error-foreground',
};

const outlineTones: Record<BadgeTone, string> = {
  neutral: 'border-border text-muted-foreground',
  info: 'border-info-foreground/40 text-info-foreground',
  success: 'border-success-foreground/40 text-success-foreground',
  warning: 'border-warning-foreground/40 text-warning-foreground',
  error: 'border-error-foreground/40 text-error-foreground',
};

function Badge({
  tone = 'neutral',
  appearance = 'soft',
  count,
  size = count === undefined ? 'sm' : 'xs',
  emphasis = 'strong',
  children,
  className,
  ...props
}: BadgeProps) {
  const numeric = count !== undefined;
  return (
    <span
      data-slot="badge"
      data-tone={tone}
      className={cn(
        'inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent font-medium whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:shrink-0',
        size === 'xs' && 'h-4 px-1.5 text-micro [&>svg]:size-2.5',
        size === 'sm' && 'h-5 px-2 text-2xs [&>svg]:size-3',
        '[&>span]:min-w-0 [&>span]:truncate',
        appearance === 'soft' ? softTones[tone] : outlineTones[tone],
        numeric && 'min-w-4 px-1 leading-none font-semibold tabular-nums',
        numeric &&
          (emphasis === 'strong'
            ? 'bg-foreground text-background'
            : 'bg-highlight text-muted-foreground'),
        className,
      )}
      {...props}
    >
      {numeric ? (count > 99 ? '99+' : count) : children}
    </span>
  );
}

export { Badge, type BadgeTone };
