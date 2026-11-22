import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '@/shared/lib/cn';

const widths = {
  narrow: 'max-w-4xl',
  standard: 'max-w-5xl',
  wide: 'max-w-6xl',
};

type Props = ComponentPropsWithoutRef<'section'> & {
  as?: 'div' | 'section';
  width?: keyof typeof widths;
};

export function PageColumn({
  as: Element = 'div',
  width = 'standard',
  className,
  ...props
}: Props) {
  return (
    <Element
      data-slot="page-column"
      className={cn('mx-auto w-full px-5', widths[width], className)}
      {...props}
    />
  );
}
