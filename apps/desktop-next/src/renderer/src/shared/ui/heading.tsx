import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type HeadingLevel = 'display' | 'page' | 'section';

type HeadingProps = ComponentProps<'h2'> & {
  as?: 'h1' | 'h2' | 'h3';
  level?: HeadingLevel;
};

const levels: Record<HeadingLevel, string> = {
  display: 'text-display font-semibold tracking-tight',
  page: 'text-title font-semibold',
  section: 'text-ui font-medium',
};

export function Heading({
  as: Element = 'h2',
  level = 'section',
  className,
  ...props
}: HeadingProps) {
  return (
    <Element
      data-slot="heading"
      className={cn('text-foreground', levels[level], className)}
      {...props}
    />
  );
}
