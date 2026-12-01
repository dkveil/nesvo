import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export function Blockquote({
  className,
  ...props
}: ComponentProps<'blockquote'>) {
  return (
    <blockquote
      data-slot="blockquote"
      className={cn(
        'space-y-3 border-l-2 pl-3 text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}
