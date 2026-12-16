import type { ComponentProps, ReactNode } from 'react';
import { Separator as SeparatorPrimitive } from 'radix-ui';
import { cn } from '@/shared/lib/cn';

type SeparatorProps = ComponentProps<typeof SeparatorPrimitive.Root>;

export function Separator({
  className,
  orientation = 'horizontal',
  decorative = true,
  ...props
}: SeparatorProps) {
  return (
    <SeparatorPrimitive.Root
      data-slot="separator"
      decorative={decorative}
      orientation={orientation}
      className={cn(
        'shrink-0 bg-border data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px',
        className,
      )}
      {...props}
    />
  );
}

type LabeledSeparatorProps = Omit<ComponentProps<'div'>, 'children'> & {
  label: ReactNode;
};

export function LabeledSeparator({
  label,
  className,
  ...props
}: LabeledSeparatorProps) {
  return (
    <div
      role="separator"
      data-slot="separator"
      className={cn(
        'flex min-w-0 items-center gap-3 text-2xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border',
        className,
      )}
      {...props}
    >
      <span className="min-w-0 truncate">{label}</span>
    </div>
  );
}
