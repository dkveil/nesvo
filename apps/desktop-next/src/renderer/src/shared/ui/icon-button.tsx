import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import { Hint } from './tooltip';

type IconButtonSize = 20 | 24 | 28 | 32;

type IconButtonProps = Omit<ComponentProps<'button'>, 'aria-label'> & {
  label: string;
  size?: IconButtonSize;
  tone?: 'default' | 'sidebar';
  shape?: 'square' | 'round';
  primary?: boolean;
  pressed?: boolean;
  shortcut?: string;
  tooltip?: boolean;
  tooltipSide?: 'right' | 'bottom' | 'top';
};

const sizeClasses: Record<IconButtonSize, string> = {
  20: "size-5 rounded-sm [&_svg:not([class*='size-'])]:size-3",
  24: "size-6 rounded-control [&_svg:not([class*='size-'])]:size-3.5",
  28: "size-7 rounded-control [&_svg:not([class*='size-'])]:size-4",
  32: "size-8 rounded-control [&_svg:not([class*='size-'])]:size-4",
};

export function IconButton({
  label,
  size = 28,
  tone = 'default',
  shape = 'square',
  primary = false,
  pressed,
  shortcut,
  tooltip = true,
  tooltipSide,
  type = 'button',
  className,
  ...props
}: IconButtonProps) {
  const button = (
    <button
      type={type}
      data-slot="icon-button"
      aria-label={label}
      aria-pressed={pressed}
      data-selected={pressed ? '' : undefined}
      className={cn(
        'focus-ring press inline-flex shrink-0 items-center justify-center transition-[color,background-color,scale] duration-fast ease-out disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
        sizeClasses[size],
        shape === 'round' && 'rounded-full',
        !primary && [
          tone === 'default' &&
            'text-muted-foreground enabled:hover:bg-accent enabled:hover:text-foreground data-selected:bg-highlight data-selected:text-foreground',
          tone === 'sidebar' &&
            'text-sidebar-icon enabled:hover:bg-sidebar-row-hover enabled:hover:text-sidebar-foreground data-selected:bg-sidebar-row-selected data-selected:text-sidebar-foreground',
        ],
        primary &&
          "rounded-full bg-primary text-primary-foreground [--focus-ring-color:var(--primary-foreground)] enabled:hover:bg-primary/90 disabled:bg-send-idle disabled:text-send-idle-foreground disabled:opacity-100 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  );
  return (
    <Hint
      label={label}
      shortcut={shortcut}
      side={tooltipSide}
      disabled={!tooltip}
    >
      {button}
    </Hint>
  );
}
