import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type FieldsetProps = Omit<ComponentProps<'fieldset'>, 'children'> & {
  legend: ReactNode;
  legendHidden?: boolean;
  children: ReactNode;
};

export function Fieldset({
  legend,
  legendHidden = false,
  className,
  children,
  ...props
}: FieldsetProps) {
  return (
    <fieldset
      data-slot="fieldset"
      className={cn('min-w-0 space-y-1.5', className)}
      {...props}
    >
      <legend
        className={cn(
          legendHidden
            ? 'sr-only'
            : 'mb-1.5 text-2xs leading-4 font-medium text-muted-foreground',
        )}
      >
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}
