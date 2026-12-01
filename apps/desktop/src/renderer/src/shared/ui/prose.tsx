import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export function Prose({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="prose"
      className={cn(
        'space-y-1.5 text-ui [overflow-wrap:anywhere] [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:whitespace-pre-wrap [&_ul]:list-disc [&_ul]:pl-5',
        className,
      )}
      {...props}
    />
  );
}
