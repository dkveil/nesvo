import type { ComponentProps, CSSProperties } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/shared/lib/cn';
import { BrandWordmark } from './brand-wordmark';
import { Panel } from './panel';
import { Separator } from './separator';

type ShellFrameProps = ComponentProps<'div'> & {
  sidebarExtent: number;
  animating?: boolean;
};

export function ShellFrame({
  sidebarExtent,
  animating = false,
  className,
  style,
  ...props
}: ShellFrameProps) {
  return (
    <Panel asChild>
      <div
        data-slot="shell-frame"
        className={cn(
          'relative flex h-screen flex-row overflow-hidden',
          animating &&
            '[transition-property:--sidebar-extent] duration-slow ease-out',
          className,
        )}
        style={
          {
            '--sidebar-extent': `${sidebarExtent}px`,
            ...style,
          } as CSSProperties
        }
        {...props}
      />
    </Panel>
  );
}

type ShellSidebarProps = ComponentProps<'aside'> & {
  expanded: boolean;
  shown: boolean;
};

export function ShellSidebar({
  expanded,
  shown,
  className,
  children,
  ...props
}: ShellSidebarProps) {
  return (
    <aside
      data-slot="shell-sidebar"
      data-state={expanded ? 'expanded' : 'collapsed'}
      className={cn(
        'relative hidden w-(--sidebar-extent) shrink-0 bg-sidebar',
        shown && 'md:block',
        className,
      )}
      {...props}
    >
      {children}
      {shown && (
        <Separator
          orientation="vertical"
          className="absolute inset-y-0 right-0 bg-sidebar-border"
        />
      )}
    </aside>
  );
}

export function ShellBrand() {
  return (
    <div
      data-slot="shell-brand"
      className="pointer-events-none absolute top-0 left-(--rail-width) hidden h-(--shell-topbar-height) items-center pl-(--shell-brand-start) select-none md:flex"
    >
      <BrandWordmark />
    </div>
  );
}

export function SidebarPanel({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-panel"
      className={cn(
        'flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground',
        className,
      )}
      {...props}
    />
  );
}

type SidebarInsetProps = ComponentProps<'div'> & { asChild?: boolean };

export function SidebarInset({
  asChild = false,
  className,
  ...props
}: SidebarInsetProps) {
  const Element = asChild ? Slot.Root : 'div';
  return (
    <Element
      data-slot="sidebar-inset"
      className={cn('px-(--sidebar-inset)', className)}
      {...props}
    />
  );
}
