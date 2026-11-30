import type { ComponentProps } from 'react';
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

type SpinnerProps = ComponentProps<'svg'> & {
  label?: string;
};

export function Spinner({ label, className, ...props }: SpinnerProps) {
  return (
    <LoaderCircle
      data-slot="spinner"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        'size-3.5 shrink-0 animate-spin text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}
