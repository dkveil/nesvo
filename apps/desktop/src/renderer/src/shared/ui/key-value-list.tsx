import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type KeyValueEntry = { key: string; label: ReactNode; value: ReactNode };

type KeyValueListProps = Omit<ComponentProps<'dl'>, 'children'> & {
  entries: KeyValueEntry[];
  density?: 'compact' | 'comfortable';
  divided?: boolean;
};

export function KeyValueList({
  entries,
  density = 'compact',
  divided = false,
  className,
  ...props
}: KeyValueListProps) {
  return (
    <dl
      data-slot="key-value-list"
      className={cn(
        'grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 text-xs',
        divided
          ? 'grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)] divide-y divide-border'
          : density === 'compact'
            ? 'gap-y-1'
            : 'gap-y-2',
        className,
      )}
      {...props}
    >
      {entries.map(entry => (
        <div
          key={entry.key}
          className={cn(
            divided
              ? 'col-span-2 grid min-h-9 grid-cols-subgrid items-center px-3 py-1.5'
              : 'contents',
          )}
        >
          <dt className="leading-5 text-muted-foreground">{entry.label}</dt>
          <dd
            className={cn(
              'min-w-0 leading-5 [overflow-wrap:anywhere] text-foreground',
              divided && 'flex justify-end text-right text-ui',
            )}
          >
            {entry.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export type { KeyValueEntry };
