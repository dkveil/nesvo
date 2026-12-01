import type { ComponentProps, ReactNode } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/shared/lib/cn';

type ChipProps = ComponentProps<'button'> & {
  size?: 'sm' | 'md';
  icon?: ReactNode;
  selected?: boolean;
  pressed?: boolean;
  asChild?: boolean;
};

const chipClasses = (size: ChipProps['size']) =>
  cn(
    'inline-flex max-w-56 min-w-0 shrink-0 items-center rounded-control align-middle text-xs text-muted-foreground [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-3.5 [&>span]:min-w-0 [&>span]:truncate',
    size === 'sm' && 'h-6 gap-1 px-1.5',
    size === 'md' && 'h-7 gap-1.5 px-2',
  );

export const Chip = ({
  size = 'md',
  icon,
  selected,
  pressed,
  asChild = false,
  type = 'button',
  className,
  children,
  ...props
}: ChipProps) => {
  const Element = asChild ? Slot.Root : 'button';
  return (
    <Element
      type={asChild ? undefined : type}
      data-slot="chip"
      data-selected={(pressed ?? selected) ? '' : undefined}
      aria-pressed={pressed}
      className={cn(
        chipClasses(size),
        'focus-ring press transition-[color,background-color,scale] duration-fast ease-out',
        'enabled:hover:bg-accent enabled:hover:text-foreground data-selected:bg-highlight data-selected:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {icon}
      <Slot.Slottable>{children}</Slot.Slottable>
    </Element>
  );
};

export type { ChipProps };
