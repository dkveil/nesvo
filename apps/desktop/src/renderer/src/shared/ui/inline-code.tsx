import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export function InlineCode({ className, ...props }: ComponentProps<'code'>) {
  return (
    <code
      data-slot="inline-code"
      className={cn(
        'rounded-sm bg-code-background px-1 font-mono text-2xs',
        className,
      )}
      {...props}
    />
  );
}
