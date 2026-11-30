import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type KbdProps = ComponentProps<'kbd'> & {
  inverse?: boolean;
};

export function Kbd({ inverse = false, className, ...props }: KbdProps) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-sm px-1 font-sans text-micro leading-none font-medium select-none',
        inverse
          ? 'bg-tooltip-key text-tooltip-foreground/70'
          : 'border bg-kbd/60 text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}

type KeyComboProps = Omit<ComponentProps<'span'>, 'children'> & {
  keys: string;
  inverse?: boolean;
};

export function KeyCombo({
  keys,
  inverse,
  className,
  ...props
}: KeyComboProps) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex items-center gap-0.5', className)}
      {...props}
    >
      {keys.split(' ').map(key => (
        <Kbd key={key} inverse={inverse}>
          {key}
        </Kbd>
      ))}
    </span>
  );
}
