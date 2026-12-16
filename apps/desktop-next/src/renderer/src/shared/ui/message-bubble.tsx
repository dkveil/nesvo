import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export function MessageBubble({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="message-bubble"
      className={cn(
        'max-w-[85%] min-w-0 rounded-composer bg-message-surface px-3.5 py-2 text-ui leading-relaxed',
        className,
      )}
      {...props}
    />
  );
}
