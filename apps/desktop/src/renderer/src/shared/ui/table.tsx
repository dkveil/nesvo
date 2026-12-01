import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export function Table({
  dense = false,
  framed = false,
  className,
  containerClassName,
  ...props
}: ComponentProps<'table'> & {
  dense?: boolean;
  framed?: boolean;
  containerClassName?: string;
}) {
  return (
    <div
      data-slot="table-container"
      className={cn(
        'relative w-full min-w-0 overflow-x-auto',
        framed && 'max-w-full rounded-surface border',
        containerClassName,
      )}
    >
      <table
        data-slot="table"
        className={cn(
          'w-full border-collapse text-left',
          dense ? 'text-xs' : 'text-ui',
          framed
            ? '[overflow-wrap:normal] [&_td]:align-top [&_th]:text-ui [&_th]:font-semibold [&_th]:text-foreground [&_thead]:bg-muted [&_tr>*]:px-3'
            : '[&_tr>*:first-child]:pl-0 [&_tr>*:last-child]:pr-0',
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn('[&_tr]:border-b', className)}
      {...props}
    />
  );
}

export function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn('h-9 border-b border-border', className)}
      {...props}
    />
  );
}

type CellProps = { numeric?: boolean };

const alignments = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
  justify: 'text-justify',
  char: '',
} as const;

export function TableHead({
  numeric = false,
  align,
  className,
  ...props
}: ComponentProps<'th'> & CellProps) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'h-8 px-2 align-middle text-2xs font-medium whitespace-nowrap text-muted-foreground',
        numeric && 'text-right',
        align && alignments[align],
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({
  numeric = false,
  muted = false,
  align,
  className,
  ...props
}: ComponentProps<'td'> & CellProps & { muted?: boolean }) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'px-2 py-1.5 align-middle',
        numeric && 'text-right whitespace-nowrap tabular-nums',
        muted && 'text-muted-foreground',
        align && alignments[align],
        className,
      )}
      {...props}
    />
  );
}
