import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export function IconTile({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      aria-hidden="true"
      data-slot="icon-tile"
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-control bg-accent text-muted-foreground [&_svg:not([class*=size-])]:size-3.5',
        className,
      )}
      {...props}
    />
  );
}
