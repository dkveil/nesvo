import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export function InlineInputFrame({
  className,
  ...props
}: ComponentProps<'span'>) {
  return (
    <span
      data-slot="inline-input-frame"
      className={cn(
        'focus-ring-within flex min-w-0 rounded-control px-1.5',
        className,
      )}
      {...props}
    />
  );
}
