import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import { cn } from '@/shared/lib/cn';
import { KeyCombo } from './kbd';

const NAVIGATION_KEYS = new Set([
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'F6',
]);
const KEYBOARD_FOCUS_WINDOW_MS = 120;
const keyboardNavigation = { at: Number.NEGATIVE_INFINITY, listeners: 0 };

const recordNavigationKey = (event: KeyboardEvent) => {
  if (NAVIGATION_KEYS.has(event.key)) keyboardNavigation.at = performance.now();
};

const focusCameFromKeyboard = (target: Element) =>
  target.matches(':focus-visible') &&
  performance.now() - keyboardNavigation.at < KEYBOARD_FOCUS_WINDOW_MS;

function TooltipProvider({
  delayDuration = 350,
  skipDelayDuration = 250,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Provider>) {
  useEffect(() => {
    if (keyboardNavigation.listeners++ === 0)
      document.addEventListener('keydown', recordNavigationKey, true);
    return () => {
      if (--keyboardNavigation.listeners === 0)
        document.removeEventListener('keydown', recordNavigationKey, true);
    };
  }, []);
  return (
    <TooltipPrimitive.Provider
      delayDuration={delayDuration}
      skipDelayDuration={skipDelayDuration}
      {...props}
    />
  );
}

function TooltipTrigger({
  onFocus,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      onFocus={event => {
        onFocus?.(event);
        if (!focusCameFromKeyboard(event.currentTarget)) event.preventDefault();
      }}
      {...props}
    />
  );
}

type TooltipContentProps = ComponentProps<typeof TooltipPrimitive.Content> & {
  shortcut?: string;
};

function TooltipContent({
  className,
  sideOffset = 10,
  collisionPadding = 8,
  shortcut,
  children,
  ...props
}: TooltipContentProps) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          'z-50 origin-(--radix-tooltip-content-transform-origin)',
          'animate-in duration-base ease-out fade-in-0 zoom-in-[0.97]',
          'data-[state=closed]:animate-out data-[state=closed]:duration-fast data-[state=closed]:fade-out-0',
          'flex h-6 items-center gap-2 rounded-[7px] bg-tooltip pr-1 pl-2 text-2xs leading-none font-medium text-tooltip-foreground shadow-(--tooltip-shadow) select-none',
          !shortcut && 'pr-2',
          className,
        )}
        {...props}
      >
        {children}
        {shortcut ? <KeyCombo keys={shortcut} inverse /> : null}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}

type HintProps = {
  label: ReactNode;
  shortcut?: string;
  side?: 'right' | 'bottom' | 'top';
  disabled?: boolean;
  children: ReactNode;
};

function Hint({
  label,
  shortcut,
  side,
  disabled = false,
  children,
}: HintProps) {
  if (disabled || !label) return children;
  return (
    <TooltipPrimitive.Root>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} shortcut={shortcut}>
        {label}
      </TooltipContent>
    </TooltipPrimitive.Root>
  );
}

export { Hint, TooltipProvider };
