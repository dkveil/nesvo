import type { ComponentProps, HTMLAttributes, ReactNode } from 'react';
import { Slot } from 'radix-ui';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { IconButton } from '@/shared/ui/icon-button';

const floatingSurface =
  'glass-popover rounded-surface border border-border shadow-(--popover-shadow)';

const panelSurfaces = {
  canvas: 'bg-background',
  raised: 'rounded-surface border border-info-panel-border bg-info-panel p-3',
  floating: floatingSurface,
  code: 'bg-code-background font-sans',
} as const;

export function Panel({
  asChild,
  surface = 'canvas',
  className,
  ...props
}: ComponentProps<'section'> & {
  asChild?: boolean;
  surface?: keyof typeof panelSurfaces;
}) {
  const Element = asChild ? Slot.Root : 'section';
  return (
    <Element
      data-slot="panel"
      className={cn(
        'flex min-h-0 min-w-0 flex-col text-foreground',
        surface === 'floating' && 'overflow-hidden',
        panelSurfaces[surface],
        className,
      )}
      {...props}
    />
  );
}

const stripEdges = { bottom: 'border-b', top: 'border-t' } as const;
type StripEdge = keyof typeof stripEdges;

export function PanelStrip({
  as: Element = 'div',
  edge = 'bottom',
  sticky = false,
  className,
  ...props
}: HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'header';
  edge?: StripEdge;
  sticky?: boolean;
}) {
  return (
    <Element
      data-slot="panel-strip"
      className={cn(
        'shrink-0 px-3 py-2',
        stripEdges[edge],
        sticky && 'sticky top-0 z-10 bg-background',
        className,
      )}
      {...props}
    />
  );
}

type PanelHeaderProps = {
  icon?: LucideIcon;
  leading?: ReactNode;
  titleBar?: boolean;
  title: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export function PanelHeader({
  icon: Icon,
  leading,
  titleBar = false,
  title,
  meta,
  children,
  className,
}: PanelHeaderProps) {
  return (
    <header
      data-slot="panel-header"
      className={cn(
        'flex h-10 shrink-0 items-center gap-1.5 border-b pr-1.5 pl-3',
        titleBar &&
          'drag-region h-(--shell-topbar-height) pr-[calc(0.375rem+var(--panel-edge-inset,0px))]',
        className,
      )}
    >
      {Icon && (
        <Icon
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      )}
      {leading}
      <h2
        className={cn(
          'text-ui font-semibold',
          meta ? 'shrink-0' : 'min-w-0 truncate',
        )}
      >
        {title}
      </h2>
      {meta && (
        <span className="min-w-0 truncate text-xs text-muted-foreground">
          {meta}
        </span>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        {children}
      </div>
    </header>
  );
}

export function PanelBody({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="panel-body"
      className={cn('min-h-0 flex-1 overflow-y-auto', className)}
      {...props}
    />
  );
}

export function PanelAction({
  className,
  ...props
}: Omit<
  ComponentProps<typeof IconButton>,
  'size' | 'tone' | 'shape' | 'surface' | 'appearance' | 'tooltipSide'
>) {
  return (
    <IconButton
      size={28}
      className={cn("[&_svg:not([class*='size-'])]:size-3.5", className)}
      {...props}
    />
  );
}

type ToolbarProps = ComponentProps<'div'> & {
  label: string;
  bordered?: boolean;
  surface?: 'flat' | 'floating';
};

export function Toolbar({
  label,
  surface = 'flat',
  bordered = true,
  className,
  ...props
}: ToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      data-slot="toolbar"
      className={cn(
        'flex min-h-9 shrink-0 items-center gap-1 px-1.5',
        surface === 'floating'
          ? floatingSurface
          : bordered && stripEdges.bottom,
        className,
      )}
      {...props}
    />
  );
}

export function ToolbarSeparator({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('mx-1 h-4 w-px shrink-0 bg-border', className)}
    />
  );
}

export function ToolbarSpacer() {
  return <span aria-hidden="true" className="flex-1" />;
}
