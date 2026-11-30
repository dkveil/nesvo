import type { ComponentProps } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export type DisclosureState = 'open' | 'closed';

export function DisclosureChevron({
  state,
  className,
}: {
  state?: DisclosureState;
  className?: ComponentProps<'svg'>['className'];
}) {
  return (
    <ChevronRight
      aria-hidden="true"
      data-state={state}
      className={cn(
        'size-3.5 shrink-0 transition-transform duration-base ease-out data-[state=open]:rotate-90',
        className,
      )}
    />
  );
}
