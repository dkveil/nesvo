import type { ComponentProps, CSSProperties } from 'react';
import { Handle } from '@xyflow/react';
import { Slot } from 'radix-ui';
import { cn } from '@/shared/lib/cn';
import { StatusDot } from '@/shared/ui/status-dot';

type GraphInteractionRegionProps = ComponentProps<'div'> & {
  asChild?: boolean;
  scroll?: boolean;
};

export function GraphInteractionRegion({
  asChild = false,
  scroll = false,
  className,
  ...props
}: GraphInteractionRegionProps) {
  const Element = asChild ? Slot.Root : 'div';
  return (
    <Element
      data-slot="graph-interaction-region"
      className={cn('nodrag nopan', scroll && 'nowheel', className)}
      {...props}
    />
  );
}

type GraphPortProps = ComponentProps<typeof Handle> & {
  offset?: string;
};

export function GraphPort({
  offset,
  className,
  style,
  children,
  ...props
}: GraphPortProps) {
  return (
    <Handle
      data-slot="graph-port"
      className={cn('flex size-2.5 items-center justify-center', className)}
      style={
        {
          top: offset,
          '--xy-handle-background-color': 'transparent',
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      {children ?? <StatusDot size="md" className="pointer-events-none" />}
    </Handle>
  );
}
