import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type RevealProps = ComponentProps<'div'> & { open: boolean };

export function Reveal({ open, className, children, ...props }: RevealProps) {
  return (
    <div
      data-slot="reveal"
      data-state={open ? 'open' : 'closed'}
      inert={!open}
      aria-hidden={!open}
      className={cn(
        'grid transition-[grid-template-rows,margin,opacity] duration-slow ease-out',
        open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0',
        className,
      )}
      {...props}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
