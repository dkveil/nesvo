import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type HelperTextProps = ComponentProps<'p'> & {
  breakAnywhere?: boolean;
};

export function HelperText({
  breakAnywhere = false,
  className,
  ...props
}: HelperTextProps) {
  return (
    <p
      data-slot="helper-text"
      className={cn(
        'helper-text',
        breakAnywhere && '[overflow-wrap:anywhere]',
        className,
      )}
      {...props}
    />
  );
}
