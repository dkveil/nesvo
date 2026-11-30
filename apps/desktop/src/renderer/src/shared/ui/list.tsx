import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type ListProps = Omit<ComponentProps<'ul'>, 'ref'> & {
  ordered?: boolean;
  markers?: boolean;
};

export function List({
  ordered = false,
  markers = false,
  className,
  ...props
}: ListProps) {
  const Element = ordered ? 'ol' : 'ul';
  return (
    <Element
      data-slot="list"
      className={cn(
        'min-w-0',
        markers
          ? [
              ordered ? 'list-decimal' : 'list-disc',
              'pl-5 marker:text-muted-foreground',
            ]
          : 'list-none',
        className,
      )}
      {...props}
    />
  );
}

export function ListItem({ className, ...props }: ComponentProps<'li'>) {
  return (
    <li data-slot="list-item" className={cn('min-w-0', className)} {...props} />
  );
}
