import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type ListRowDensity = 'compact' | 'two-line';

type ListRowProps = Omit<ComponentProps<'button'>, 'title'> & {
  density?: ListRowDensity;
  leading?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  description?: ReactNode;
  selected?: boolean;
};

export function ListRow({
  density = 'compact',
  leading,
  title,
  meta,
  description,
  selected = false,
  type = 'button',
  className,
  ...props
}: ListRowProps) {
  const twoLine = density === 'two-line';
  return (
    <button
      type={type}
      data-slot="list-row"
      data-density={density}
      data-selected={selected ? '' : undefined}
      className={cn(
        'focus-ring flex w-full min-w-0 rounded-control pr-2 pl-2 text-left text-sidebar-foreground transition-colors duration-fast',
        'enabled:hover:bg-sidebar-row-hover data-selected:bg-sidebar-row-selected data-selected:shadow-(--sidebar-row-selected-shadow)',
        'disabled:cursor-not-allowed disabled:opacity-50',
        twoLine
          ? 'min-h-10 items-start gap-1.5 py-1 text-ui'
          : 'h-7 items-center gap-2 text-ui',
        className,
      )}
      {...props}
    >
      {leading ? (
        <span
          className={cn(
            'flex shrink-0 items-center text-sidebar-icon [&_svg:not([class*=size-])]:size-3.5',
            twoLine && 'h-5',
          )}
        >
          {leading}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn('min-w-0 flex-1 truncate', twoLine && 'font-medium')}
          >
            {title}
          </span>
          {meta && twoLine ? (
            <span className="flex shrink-0 items-center gap-1 text-ui leading-5 text-sidebar-muted-foreground tabular-nums">
              {meta}
            </span>
          ) : null}
        </span>
        {description && twoLine ? (
          <span className="truncate text-2xs text-sidebar-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
    </button>
  );
}
