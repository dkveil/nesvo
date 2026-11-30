import { cn } from '@/shared/lib/cn';

export type SelectTriggerSize = 'sm' | 'md' | 'lg';
export type SelectTriggerVariant = 'default' | 'ghost';

export function selectTriggerClassName(
  size: SelectTriggerSize,
  variant: SelectTriggerVariant,
  fullWidth: boolean,
) {
  return cn(
    "focus-ring flex w-fit items-center justify-between gap-1.5 rounded-control whitespace-nowrap transition-[color,background-color,border-color] duration-fast disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-muted-foreground *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-2 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
    variant === 'default' &&
      'border border-input bg-transparent shadow-xs aria-invalid:border-error-foreground dark:bg-input/30 dark:enabled:hover:bg-input/50',
    variant === 'ghost' &&
      'text-muted-foreground enabled:hover:bg-accent enabled:hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground',
    size === 'sm' && 'h-7 px-2 text-ui',
    size === 'md' && 'h-8 px-2.5 text-ui',
    size === 'lg' && 'h-9 px-3 text-sm',
    fullWidth && 'w-full min-w-0',
  );
}
