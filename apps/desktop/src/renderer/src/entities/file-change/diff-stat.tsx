import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type DiffStatProps = Omit<ComponentProps<'span'>, 'children'> & {
  additions: number;
  deletions: number;
};

export function DiffStat({
  additions,
  deletions,
  className,
  ...props
}: DiffStatProps) {
  return (
    <span
      data-slot="diff-stat"
      className={cn(
        'inline-flex shrink-0 gap-1.5 font-mono tabular-nums',
        'text-2xs',
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className="text-success-foreground">
        +{additions}
      </span>
      <span aria-hidden="true" className="text-error-foreground">
        −{deletions}
      </span>
      <span className="sr-only">
        {additions} added, {deletions} removed
      </span>
    </span>
  );
}
