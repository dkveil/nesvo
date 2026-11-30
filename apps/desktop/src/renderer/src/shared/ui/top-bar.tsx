import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/shared/lib/cn';

type TopBarProps = ComponentProps<'div'> & {
  asChild?: boolean;
  drag?: boolean;
  macInset?: boolean;
  controlsInset?: boolean;
  centered?: boolean;
};

export function TopBar({
  asChild = false,
  drag = true,
  macInset = false,
  controlsInset = false,
  centered = false,
  className,
  ...props
}: TopBarProps) {
  const Element = asChild ? Slot.Root : 'div';
  return (
    <Element
      data-slot="top-bar"
      className={cn(
        'flex h-(--shell-topbar-height) shrink-0 items-center gap-1.5',
        drag && 'drag-region',
        centered
          ? 'w-full justify-center'
          : macInset
            ? 'pl-(--mac-titlebar-padding)'
            : 'pl-[calc(0.5rem+var(--titlebar-inset-left))]',
        !centered &&
          (controlsInset
            ? 'pr-[calc(var(--shell-gutter)+var(--titlebar-inset-right))]'
            : 'pr-(--sidebar-inset)'),
        className,
      )}
      {...props}
    />
  );
}
