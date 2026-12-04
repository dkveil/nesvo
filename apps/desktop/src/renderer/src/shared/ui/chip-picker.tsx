import { useContext, useState, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { PanelStrip } from '@/shared/ui/panel';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { popoverEdgeContext } from '@/shared/ui/popover-edge';
import { Separator } from '@/shared/ui/separator';
import { Hint } from '@/shared/ui/tooltip';

type ChipPickerProps = {
  label: string;
  trigger: ReactNode;
  hint?: ReactNode;
  shortcut?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: 'top' | 'bottom';
  size?: 'md' | 'lg';
  header?: ReactNode;
  footer?: ReactNode;
  start?: ReactNode;
  end?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function ChipPicker({
  label,
  trigger,
  hint,
  shortcut,
  open,
  onOpenChange,
  side = 'top',
  size = 'md',
  header,
  footer,
  start,
  end,
  className,
  children,
}: ChipPickerProps) {
  const align = useContext(popoverEdgeContext);
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = typeof open === 'boolean';
  const isOpen = isControlled ? open : internalOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };
  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <Hint label={hint} shortcut={shortcut}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      </Hint>
      <PopoverContent
        side={side}
        align={align}
        collisionPadding={12}
        aria-label={label}
        size={size}
        padding="none"
        data-slot="chip-picker"
        className="flex max-h-[min(28rem,var(--radix-popover-content-available-height))] overflow-hidden"
      >
        {start && <div className="shrink-0 p-1">{start}</div>}
        {start && <Separator orientation="vertical" />}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {header && (
            <div className="flex h-9 shrink-0 items-center justify-between gap-2 pr-1.5 pl-3">
              {header}
            </div>
          )}
          <div
            className={cn(
              'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2',
              header && 'pt-0',
              className,
            )}
          >
            {children}
          </div>
          {footer && (
            <PanelStrip
              edge="top"
              className="flex h-9 items-center justify-between gap-2 py-0 pr-1.5 pl-3"
            >
              {footer}
            </PanelStrip>
          )}
        </div>
        {end && <Separator orientation="vertical" />}
        {end}
      </PopoverContent>
    </Popover>
  );
}
