import { cn } from '@/shared/lib/cn';

export type SelectTriggerVariant = 'default' | 'ghost';

export const selectTriggerClassName = (variant: SelectTriggerVariant) =>
  cn(
    "focus-ring flex h-7 w-fit min-w-0 items-center justify-between gap-1.5 rounded-control px-2 text-xs whitespace-nowrap transition-[color,background-color,border-color] duration-fast disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-muted-foreground *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5 [&_svg:not([class*='text-'])]:text-muted-foreground",
    variant === 'default' &&
      'border border-input bg-input/30 shadow-xs enabled:hover:bg-input/50',
    variant === 'ghost' &&
      'text-muted-foreground enabled:hover:bg-accent enabled:hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground',
  );
