import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type MeterRingProps = ComponentProps<'span'> & {
  value: number | null;
  stale?: boolean;
  pending?: boolean;
};

const RING_RADIUS = 15;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const clamp = (value: number) => Math.min(100, Math.max(0, value));

export function MeterRing({
  value,
  stale = false,
  pending = false,
  className,
  children,
  ...props
}: MeterRingProps) {
  const offset = RING_CIRCUMFERENCE * (1 - clamp(value ?? 0) / 100);
  return (
    <span
      data-slot="meter-ring"
      className={cn('relative grid size-6 place-items-center', className)}
      {...props}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 36 36"
        className="pointer-events-none absolute inset-0 size-full -rotate-90"
      >
        <circle
          cx="18"
          cy="18"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="2.5"
          strokeDasharray={value === null ? '2 3' : undefined}
          className={cn(
            'stroke-(--usage-ring-track)',
            pending && 'animate-pulse',
          )}
        />
        {value !== null && (
          <circle
            cx="18"
            cy="18"
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={offset}
            className={cn(
              'transition-[stroke-dashoffset] duration-slow ease-out',
              stale && 'opacity-45',
            )}
          />
        )}
      </svg>
      {children}
    </span>
  );
}
