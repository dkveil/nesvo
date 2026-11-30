import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export function MeterRows({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      data-slot="meter-rows"
      className={cn(
        'grid grid-cols-[minmax(0,auto)_minmax(3rem,1fr)_auto] gap-x-3',
        className,
      )}
      {...props}
    />
  );
}

type MeterRowProps = Omit<ComponentProps<'div'>, 'children'> & {
  label: ReactNode;
  icon?: ReactNode;
  meter: ReactNode;
  value: ReactNode;
};

export function MeterRow({
  label,
  icon,
  meter,
  value,
  className,
  ...props
}: MeterRowProps) {
  return (
    <div
      data-slot="meter-row"
      className={cn(
        'col-span-3 grid h-6 grid-cols-subgrid items-center rounded-control px-2 text-xs',
        props.tabIndex != null && 'focus-ring',
        className,
      )}
      {...props}
    >
      <span className="flex min-w-0 items-center gap-2 text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      {meter}
      <span className="text-right font-semibold tabular-nums">{value}</span>
    </div>
  );
}
