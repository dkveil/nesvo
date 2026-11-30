import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type TextareaProps = ComponentProps<'textarea'> & {
  size?: 'sm' | 'md';
  resize?: 'none';
  mono?: boolean;
  ghost?: boolean;
};

function Textarea({
  className,
  size = 'sm',
  ghost = false,
  resize = ghost ? 'none' : undefined,
  mono = false,
  ...props
}: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      data-size={size}
      className={cn(
        'flex field-sizing-content w-full text-foreground transition-[color,background-color,border-color] duration-fast outline-none disabled:cursor-not-allowed disabled:opacity-50',
        ghost
          ? 'rounded-none border-0 bg-transparent p-0 text-ui shadow-none'
          : [
              'focus-ring min-h-16 rounded-control border border-input bg-transparent shadow-xs dark:bg-input/30',
              'aria-invalid:border-error-foreground',
              size === 'sm' && 'px-2 py-1.5 text-ui',
              size === 'md' && 'px-2.5 py-1.5 text-ui',
            ],
        mono && 'font-mono text-xs leading-5 placeholder:font-sans',
        resize === 'none' && 'resize-none',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea, type TextareaProps };
