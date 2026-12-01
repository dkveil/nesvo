import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type Props = Omit<ComponentProps<'div'>, 'children'> & {
  heading: ReactNode;
  details: ReactNode;
  children?: ReactNode;
  centerActions?: boolean;
};

export function DecisionRow({
  heading,
  details,
  children,
  centerActions = false,
  className,
  ...props
}: Props) {
  return (
    <div
      data-slot="list-row"
      data-density="block"
      className={cn(
        'relative flex min-w-0 items-center rounded-control pl-2 text-foreground',
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          'grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 py-2 pr-2 text-left text-ui',
          '[&_[data-inbox-actions]]:col-start-2 [&_[data-inbox-actions]]:row-start-1 [&_[data-inbox-actions]]:flex [&_[data-inbox-actions]]:min-h-7 [&_[data-inbox-actions]]:items-center [&_[data-inbox-actions]]:justify-end [&_[data-inbox-actions]]:gap-2',
          centerActions
            ? '[&_[data-inbox-actions]]:row-end-3 [&_[data-inbox-actions]]:self-center'
            : '[&_[data-inbox-actions]]:self-start',
        )}
      >
        <div
          data-inbox-heading
          className={cn(
            'col-start-1 row-start-1 min-w-0 text-ui',
            !centerActions &&
              'flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1',
          )}
        >
          {heading}
        </div>
        <div className="col-start-1 row-start-2 min-w-0 space-y-1">
          {details}
        </div>
        {children}
      </div>
    </div>
  );
}
