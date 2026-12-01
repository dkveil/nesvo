import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { IconButton } from '@/shared/ui/icon-button';

type TabOption<T extends string> = {
  value: T;
  label: string;
  icon?: ReactNode;
  count?: number;
  closable?: boolean;
};

type TabsProps<T extends string> = {
  label: string;
  value: T;
  options: TabOption<T>[];
  onClose?: (value: T) => void;
  editor?: boolean;
  keepLabelsVisible?: boolean;
  className?: string;
};

type Indicator = { left: number; width: number };

type TabsRootProps<T extends string> = Omit<
  ComponentProps<typeof TabsPrimitive.Root>,
  'value' | 'defaultValue' | 'onValueChange' | 'onChange'
> & {
  value: T;
  onChange: (value: T) => void;
};

export function TabsRoot<T extends string>({
  value,
  onChange,
  className,
  ...props
}: TabsRootProps<T>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      value={value}
      onValueChange={next => onChange(next as T)}
      className={cn('contents', className)}
      {...props}
    />
  );
}

const offsetWithin = (element: HTMLElement, container: HTMLElement) => {
  let left = 0;
  let node: Element | null = element;
  while (node instanceof HTMLElement && node !== container) {
    left += node.offsetLeft;
    node = node.offsetParent;
  }
  return left;
};

function useIndicator(active: string, layoutKey: string) {
  const list = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<Indicator | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const container = list.current;
      const tab = container?.querySelector<HTMLElement>(
        '[role="tab"][aria-selected="true"]',
      );
      if (!container || !tab) return;
      const next = {
        left: offsetWithin(tab, container),
        width: tab.offsetWidth,
      };
      setIndicator(previous =>
        previous?.left === next.left && previous.width === next.width
          ? previous
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (list.current) {
      observer.observe(list.current);
      for (const tab of list.current.children) observer.observe(tab);
    }
    return () => observer.disconnect();
  }, [active, layoutKey]);
  return { list, indicator };
}

export function Tabs<T extends string>({
  label,
  value,
  options,
  onClose,
  editor = false,
  keepLabelsVisible = false,
  className,
}: TabsProps<T>) {
  const layoutKey = options
    .map(option => `${option.value}:${option.label}:${option.count ?? ''}`)
    .join('|');
  const { list, indicator } = useIndicator(value, layoutKey);
  const variant = editor ? 'editor' : 'underline';
  const close = (option: T) => {
    const focused = list.current?.contains(document.activeElement);
    onClose?.(option);
    if (focused) {
      requestAnimationFrame(() => {
        if (document.activeElement !== document.body) return;
        list.current
          ?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
          ?.focus();
      });
    }
  };
  return (
    <TabsPrimitive.List
      ref={list}
      data-slot="tabs-list"
      loop
      aria-label={label}
      data-variant={variant}
      className={cn(
        'relative flex shrink-0 items-stretch',
        variant === 'underline' && 'h-8 gap-1 border-b px-2',
        variant === 'editor' && 'h-8 overflow-x-auto border-b bg-card',
        keepLabelsVisible && 'overflow-x-auto',
        className,
      )}
    >
      {options.map(option => {
        const selected = option.value === value;
        const closable = variant === 'editor' && option.closable && !!onClose;
        return (
          <div
            key={option.value}
            data-selected={selected ? '' : undefined}
            className={cn(
              'group/tab relative flex min-w-0 items-stretch',
              keepLabelsVisible && 'shrink-0',
              variant === 'editor' &&
                'max-w-48 border-r text-muted-foreground transition-colors duration-fast hover:text-foreground data-selected:bg-background data-selected:text-foreground',
            )}
          >
            <TabsPrimitive.Trigger
              data-slot="tabs-trigger"
              data-tab={option.value}
              value={option.value}
              onPointerDown={event => {
                event.currentTarget.dataset.pointerFocus = '';
              }}
              onBlur={event => {
                delete event.currentTarget.dataset.pointerFocus;
              }}
              onKeyDown={event => {
                delete event.currentTarget.dataset.pointerFocus;
                if (event.key === 'Delete' && closable) {
                  event.preventDefault();
                  close(option.value);
                }
              }}
              onAuxClick={event => {
                if (event.button === 1 && closable) {
                  event.preventDefault();
                  close(option.value);
                }
              }}
              className={cn(
                'focus-ring flex min-w-0 items-center data-pointer-focus:outline-none! gap-1.5 text-xs whitespace-nowrap transition-colors duration-fast ease-out [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-3.5',
                variant === 'underline' &&
                  'rounded-sm px-2 text-muted-foreground hover:text-foreground aria-selected:text-foreground',
                variant === 'underline' && keepLabelsVisible && 'px-1.5',
                variant === 'editor' && 'pl-3',
                variant === 'editor' && (closable ? 'pr-1' : 'pr-3'),
              )}
            >
              {option.icon}
              <span className="truncate">{option.label}</span>
              {option.count != null && (
                <span className="text-2xs text-muted-foreground tabular-nums">
                  {option.count}
                </span>
              )}
            </TabsPrimitive.Trigger>
            {closable && (
              <span className="flex items-center pr-1.5">
                <IconButton
                  size={20}
                  tabIndex={-1}
                  label={`Close ${option.label}`}
                  tooltip={false}
                  onClick={() => close(option.value)}
                  className="size-4 rounded-sm opacity-0 group-hover/tab:opacity-100 group-data-selected/tab:opacity-100"
                >
                  <X aria-hidden="true" />
                </IconButton>
              </span>
            )}
            {variant === 'editor' && selected && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-px bg-foreground/70"
              />
            )}
          </div>
        );
      })}
      {variant === 'underline' && indicator && (
        <span
          aria-hidden="true"
          style={{
            transform: `translateX(${indicator.left}px)`,
            width: indicator.width,
          }}
          className="pointer-events-none absolute bottom-0 left-0 h-px bg-foreground transition-[transform,width] duration-base ease-out"
        />
      )}
    </TabsPrimitive.List>
  );
}

export function TabPanel({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn('focus-ring', className)}
      {...props}
    />
  );
}
