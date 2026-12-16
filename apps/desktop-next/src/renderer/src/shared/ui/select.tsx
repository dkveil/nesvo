import type { ComponentProps, ReactNode } from 'react';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '@/shared/lib/cn';
import { menuItem, menuLabel, menuSurface } from './menu-styles';
import {
  selectTriggerClassName,
  type SelectTriggerVariant,
} from './select-styles';

const Select = SelectPrimitive.Root;

function SelectValue(props: ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

type SelectTriggerProps = ComponentProps<typeof SelectPrimitive.Trigger> & {
  variant?: SelectTriggerVariant;
};

function SelectTrigger({
  variant = 'ghost',
  className,
  children,
  ...props
}: SelectTriggerProps) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(selectTriggerClassName(variant), className)}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDownIcon className="size-3 opacity-60" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

type SelectContentProps = ComponentProps<typeof SelectPrimitive.Content> & {
  header?: ReactNode;
  footer?: ReactNode;
};

function SelectContent({
  className,
  children,
  header,
  footer,
  position = 'popper',
  sideOffset = 4,
  ...props
}: SelectContentProps) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        position={position}
        sideOffset={sideOffset}
        className={cn(
          menuSurface,
          'relative max-h-[min(18rem,var(--radix-select-content-available-height,100dvh))] min-w-[max(8rem,var(--radix-select-trigger-width))] origin-(--radix-select-content-transform-origin) p-0',
          className,
        )}
        {...props}
      >
        {header ? (
          <div aria-hidden="true" className={cn(menuLabel, 'mx-1 mt-1')}>
            {header}
          </div>
        ) : null}
        <SelectPrimitive.Viewport className="p-1">
          {children}
        </SelectPrimitive.Viewport>
        {footer ? (
          <div
            aria-hidden="true"
            className="flex h-8 items-center justify-between gap-3 border-t px-3"
          >
            {footer}
          </div>
        ) : null}
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

type SelectItemProps = ComponentProps<typeof SelectPrimitive.Item> & {
  icon?: ReactNode;
};

function SelectItem({ className, children, icon, ...props }: SelectItemProps) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(menuItem, 'pr-8', className)}
      {...props}
    >
      {icon}
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <span className="absolute right-2 flex size-3.5 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="size-3.5 text-foreground" />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  );
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
