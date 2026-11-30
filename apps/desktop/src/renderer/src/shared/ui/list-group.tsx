import type { HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

type ListGroupProps = HTMLAttributes<HTMLElement> & {
  as?: 'ul' | 'ol' | 'dl' | 'div' | 'nav' | 'section' | 'tbody';
  variant?: 'divided' | 'bordered';
};

export function ListGroup({
  as: Element = 'ul',
  variant = 'divided',
  className,
  ...props
}: ListGroupProps) {
  return (
    <Element
      role={Element === 'ul' || Element === 'ol' ? 'list' : undefined}
      data-slot="list-group"
      className={cn(
        'divide-y divide-border',
        variant === 'bordered' && 'rounded-surface border border-border',
        className,
      )}
      {...props}
    />
  );
}
