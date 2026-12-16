import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { cn } from '@/shared/lib/cn';

const buttonVariants = cva(
  "focus-ring press inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale] duration-fast ease-out disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground [--focus-ring-color:var(--primary-foreground)] not-disabled:hover:bg-primary/90',
        destructive:
          'bg-destructive/70 text-white [--focus-ring-color:white] not-disabled:hover:bg-destructive/80',
        outline:
          'border border-input bg-input/30 shadow-xs not-disabled:hover:bg-input/50 not-disabled:hover:text-accent-foreground',
        secondary:
          'bg-secondary text-secondary-foreground not-disabled:hover:bg-highlight',
        ghost:
          'not-disabled:hover:bg-accent not-disabled:hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-foreground',
        quiet:
          'font-normal text-muted-foreground not-disabled:hover:bg-accent not-disabled:hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground',
      },
      size: {
        xs: "h-6 gap-1 px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1.5 px-2.5 text-ui has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3.5",
        md: 'h-8 gap-1.5 px-3 text-ui has-[>svg]:px-2.5',
        lg: 'h-9 px-4 text-sm has-[>svg]:px-3',
      },
    },
    defaultVariants: { variant: 'default', size: 'sm' },
  },
);

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

function Button({
  className,
  variant = 'default',
  size = 'sm',
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants, type ButtonProps };
