import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import { Spinner } from '@/shared/ui/spinner';

import { toneText, type Tone } from '@/entities/status/tone';

type StatusDotVariant = 'solid' | 'hollow' | 'spinner';

type StatusDotProps = ComponentProps<'span'> & {
  tone?: Tone;
  variant?: StatusDotVariant;
  size?: 'sm' | 'md';
  pulse?: boolean;
  ringClassName?: string;
  label?: string;
};

export function StatusDot({
  tone = 'neutral',
  variant = 'solid',
  size = 'sm',
  pulse = false,
  ringClassName,
  label,
  className,
  ...props
}: StatusDotProps) {
  const spinner = variant === 'spinner';
  return (
    <span
      data-slot="status-dot"
      data-variant={variant}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        'inline-block shrink-0 rounded-full',
        size === 'sm' && 'size-1.5',
        size === 'md' && 'size-2',
        toneText[tone],
        variant === 'solid' && 'bg-current',
        variant === 'hollow' && 'border-[1.5px] border-current',
        spinner && 'inline-flex items-center justify-center',
        pulse && 'animate-pulse',
        ringClassName && ['box-content border-2', ringClassName],
        className,
      )}
      {...props}
    >
      {spinner && (
        <Spinner
          className={cn(
            '-m-px stroke-3',
            size === 'sm' ? 'size-2' : 'size-2.5',
            'text-current',
          )}
        />
      )}
    </span>
  );
}

export type { StatusDotVariant };
