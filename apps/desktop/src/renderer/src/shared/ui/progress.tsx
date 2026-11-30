import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

import type { Tone } from '@/entities/status/tone';

type ProgressProps = Omit<ComponentProps<'div'>, 'children' | 'role'> & {
  value: number | null;
  label: string;
  tone?: Tone;
  stale?: boolean;
} & (
    | { role?: 'progressbar'; indeterminate?: boolean }
    | { role: 'meter'; indeterminate?: never }
  );

const fillTones: Record<Tone, string> = {
  neutral: 'bg-foreground/70',
  info: 'bg-info-foreground',
  success: 'bg-success-foreground',
  warning: 'bg-warning-foreground',
  error: 'bg-error-foreground',
};

const clamp = (value: number) => Math.min(100, Math.max(0, value));

export function Progress({
  label,
  value,
  role = 'progressbar',
  tone = 'neutral',
  stale = false,
  indeterminate = false,
  className,
  'aria-valuetext': valueText,
  ...props
}: ProgressProps) {
  const unavailable = value === null && !indeterminate;
  const amount = value === null ? undefined : clamp(value);
  return (
    <div
      {...props}
      data-slot="progress"
      role={role}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : amount}
      aria-valuetext={valueText ?? (unavailable ? 'Unavailable' : undefined)}
      aria-busy={indeterminate || undefined}
      data-stale={stale ? '' : undefined}
      className={cn(
        'relative h-1 w-full min-w-0 overflow-hidden rounded-full',
        unavailable
          ? 'bg-[repeating-linear-gradient(90deg,var(--usage-ring-track)_0_3px,transparent_3px_6px)]'
          : 'bg-track',
        className,
      )}
    >
      {!unavailable && (
        <span
          className={cn(
            'absolute inset-y-0 left-0 rounded-full',
            fillTones[tone],
            stale && 'opacity-45',
            indeterminate
              ? 'w-2/5 animate-[progress-indeterminate_1.4s_ease-in-out_infinite]'
              : 'transition-[width] duration-slow ease-out',
          )}
          style={indeterminate ? undefined : { width: amount + '%' }}
        />
      )}
    </div>
  );
}
