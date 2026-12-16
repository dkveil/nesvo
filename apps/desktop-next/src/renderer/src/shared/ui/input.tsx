import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type InputProps = ComponentProps<'input'> & {
  variant?: 'default' | 'ghost';
  mono?: boolean;
};

export function Input({
  className,
  variant = 'default',
  mono = false,
  ...props
}: InputProps) {
  return (
    <input
      data-slot="input"
      className={cn(
        'h-7 w-full min-w-0 text-ui text-foreground transition-[color,background-color,border-color] duration-fast outline-none disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'default' &&
          'focus-ring rounded-control border border-input bg-input/30 px-2 shadow-xs aria-invalid:border-error-foreground',
        variant === 'ghost' && 'border-0 bg-transparent p-0 shadow-none',
        mono && 'font-mono text-xs placeholder:font-sans',
        className,
      )}
      {...props}
    />
  );
}
