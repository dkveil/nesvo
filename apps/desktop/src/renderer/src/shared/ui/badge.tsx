import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

import { toneText, type Tone } from '@/entities/status/tone';

type BadgeProps = ComponentProps<'span'> & {
  tone?: Tone;
  appearance?: 'soft' | 'outline';
  size?: 'xs' | 'sm';
  count?: number;
  emphasis?: 'strong' | 'muted';
};

const softTones: Record<Tone, string> = {
  neutral: 'bg-highlight',
  info: 'bg-info-foreground/12',
  success: 'bg-success-foreground/12',
  warning: 'bg-warning-foreground/14',
  error: 'bg-error-foreground/12',
};

const outlineTones: Record<Tone, string> = {
  neutral: 'border-border',
  info: 'border-info-foreground/40',
  success: 'border-success-foreground/40',
  warning: 'border-warning-foreground/40',
  error: 'border-error-foreground/40',
};

const Badge = ({
  tone = 'neutral',
  appearance = 'soft',
  count,
  size = count === undefined ? 'sm' : 'xs',
  emphasis = 'strong',
  children,
  className,
  ...props
}: BadgeProps) => {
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
        tone === 'neutral' && appearance === 'soft'
          ? 'text-secondary-foreground'
          : toneText[tone],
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
};

export { Badge };
