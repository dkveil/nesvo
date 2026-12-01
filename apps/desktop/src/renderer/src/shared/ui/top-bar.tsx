import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/shared/lib/cn';

type TopBarProps = ComponentProps<'div'> & {
  asChild?: boolean;
  drag?: boolean;
  macInset?: boolean;
  controlsInset?: boolean;
  centered?: boolean;
  besideSidebar?: boolean;
};

const startInset = ({
  macInset,
  besideSidebar,
}: Pick<TopBarProps, 'macInset' | 'besideSidebar'>) => {
  if (besideSidebar)
    return [
      'pl-[calc(0.5rem+var(--titlebar-inset-left))]',
      macInset
        ? 'md:pl-[max(var(--sidebar-inset),calc(var(--titlebar-inset-left)-var(--rail-width)-var(--sidebar-extent)))]'
        : 'md:pl-[max(0.5rem,calc(var(--shell-brand-end)-var(--sidebar-extent)))]',
    ];
  return macInset
    ? 'pl-(--mac-titlebar-padding)'
    : 'pl-[calc(0.5rem+var(--titlebar-inset-left))]';
};

const endInset = ({
  controlsInset,
  besideSidebar,
}: Pick<TopBarProps, 'controlsInset' | 'besideSidebar'>) => {
  if (controlsInset)
    return 'pr-[calc(var(--shell-gutter)+var(--titlebar-inset-right))]';
  return besideSidebar ? 'pr-(--shell-gutter)' : 'pr-(--sidebar-inset)';
};

export function TopBar({
  asChild = false,
  drag = true,
  macInset = false,
  controlsInset = false,
  centered = false,
  besideSidebar = false,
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
          : [
              startInset({ macInset, besideSidebar }),
              endInset({ controlsInset, besideSidebar }),
            ],
        className,
      )}
      {...props}
    />
  );
}
