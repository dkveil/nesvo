import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/shared/lib/cn';

type TopBarProps = ComponentProps<'div'> & {
  asChild?: boolean;
  controlsInset?: boolean;
};

export function TopBar({
  asChild = false,
  controlsInset = false,
  className,
  ...props
}: TopBarProps) {
  const Element = asChild ? Slot.Root : 'div';
  return (
    <Element
      data-slot="top-bar"
      className={cn(
        'drag-region flex h-(--shell-topbar-height) shrink-0 items-center gap-1.5 pl-[calc(0.75rem+var(--titlebar-inset-left))]',
        controlsInset
          ? 'pr-[calc(var(--shell-gutter)+var(--titlebar-inset-right))]'
          : 'pr-(--sidebar-inset)',
        className,
      )}
      {...props}
    />
  );
}
