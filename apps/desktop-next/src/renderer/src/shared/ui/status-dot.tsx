import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import { toneText, type Tone } from '@/shared/lib/tone';
import { Spinner } from './spinner';

export type StatusDotVariant = 'solid' | 'hollow' | 'spinner';

type StatusDotProps = ComponentProps<'span'> & {
  tone?: Tone;
  variant?: StatusDotVariant;
  size?: 'sm' | 'md';
};

export function StatusDot({
  tone = 'neutral',
  variant = 'solid',
  size = 'sm',
  className,
  ...props
}: StatusDotProps) {
  const spinner = variant === 'spinner';
  return (
    <span
      data-slot="status-dot"
      data-variant={variant}
      aria-hidden="true"
      className={cn(
        'inline-block shrink-0 rounded-full',
        size === 'sm' && 'size-1.5',
        size === 'md' && 'size-2',
        toneText[tone],
        variant === 'solid' && 'bg-current',
        variant === 'hollow' && 'border-[1.5px] border-current',
        spinner && 'inline-flex items-center justify-center',
        className,
      )}
      {...props}
    >
      {spinner ? (
        <Spinner
          className={cn(
            '-m-px stroke-3 text-current',
            size === 'sm' ? 'size-2' : 'size-2.5',
          )}
        />
      ) : null}
    </span>
  );
}
