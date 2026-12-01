import {
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import {
  DisclosureChevron,
  type DisclosureState,
} from '@/shared/ui/disclosure-chevron';
import { Input } from '@/shared/ui/input';
import { StatusDot } from '@/shared/ui/status-dot';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/lib/cn';

type DataAttributes = {
  [key: `data-${string}`]: string | number | boolean | undefined;
};

type ListRowDensity = 'tree' | 'compact' | 'two-line' | 'block';
type ListRowSize = 'md' | 'sm';

type ListRowProps = Omit<ComponentProps<'div'>, 'title' | 'onClick'> & {
  density?: ListRowDensity;
  size?: ListRowSize;
  tone?: 'default' | 'sidebar';
  heading?: boolean;
  disclosure?: DisclosureState;
  count?: number;
  leading?: ReactNode;
  labelFor?: string;
  title?: ReactNode;
  meta?: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
  actions?: ReactNode;
  actionsPlacement?: 'inline' | 'overlay' | 'visible';
  toggle?: ReactNode;
  tooltip?: ReactNode;
  unread?: boolean;
  selected?: boolean;
  disabled?: boolean;
  level?: number;
  columns?: string;
  dropIndicator?: 'before' | 'after' | 'inside' | null;
  onClick?: ComponentProps<'button'>['onClick'];
  mainProps?: Omit<ComponentProps<'button'>, 'children' | 'onClick'> &
    DataAttributes;
};

const TREE_INDENT_PX = 12;
const BASE_INSET_PX = 8;
const ROW_TOOLTIP_DELAY_MS = 600;
const KEYBOARD_NAVIGATION_KEYS = new Set([
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'F6',
]);

const densityClasses: Record<ListRowSize, Record<ListRowDensity, string>> = {
  md: {
    tree: 'h-5.5 gap-1.5 text-ui',
    compact: 'h-7 gap-2 text-ui',
    'two-line': 'min-h-11 gap-2.5 py-1 text-ui',
    block: 'grid items-start gap-x-5 gap-y-1 py-2.5 text-ui',
  },
  sm: {
    tree: 'h-5.5 gap-1.5 text-xs',
    compact: 'h-7 gap-1.5 text-xs',
    'two-line': 'min-h-10 items-start gap-1.5 py-1 text-ui',
    block: 'grid items-start gap-x-5 gap-y-1 py-2.5 text-xs',
  },
};

const hiddenWhileActionsShow =
  'group-hover/row:invisible group-focus-within/row:invisible group-has-[[data-slot=list-row-actions]_[aria-expanded=true]]/row:invisible';

function useRowTooltip(enabled: boolean) {
  const [leadingHovered, setLeadingHovered] = useState(false);
  const [rowHovered, setRowHovered] = useState(false);
  const [rowFocused, setRowFocused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leave = () => {
    clearTimeout(timer.current);
    setRowHovered(false);
  };
  return {
    open: enabled && (leadingHovered || rowHovered || rowFocused),
    setLeadingHovered,
    enter: () => {
      if (!enabled) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () => setRowHovered(true),
        ROW_TOOLTIP_DELAY_MS,
      );
    },
    leave,
    keyUp: (key: string, target: Element) => {
      if (KEYBOARD_NAVIGATION_KEYS.has(key))
        setRowFocused(enabled && target.matches(':focus-visible'));
    },
    blur: () => setRowFocused(false),
  };
}

export function ListRow({
  density = 'compact',
  size = 'md',
  tone = 'default',
  heading = false,
  disclosure,
  count,
  leading,
  labelFor,
  title,
  meta,
  description,
  trailing,
  actions,
  actionsPlacement = 'inline',
  toggle,
  tooltip,
  unread = false,
  selected = false,
  disabled = false,
  level = 0,
  columns,
  dropIndicator = null,
  onClick,
  mainProps,
  className,
  style,
  children,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  'aria-expanded': ariaExpanded = disclosure
    ? disclosure === 'open'
    : undefined,
  'aria-haspopup': ariaHasPopup,
  'aria-controls': ariaControls,
  ...props
}: ListRowProps) {
  const interactive = !!onClick;
  const rowTooltip = useRowTooltip(!!tooltip && !!leading && interactive);
  const Main = labelFor ? 'label' : 'div';
  const sidebar = tone === 'sidebar';
  const overlay = !!actions && actionsPlacement === 'overlay';
  const twoLine = density === 'two-line';
  const mutedText = sidebar
    ? 'text-sidebar-muted-foreground'
    : 'text-muted-foreground';
  const disclosureProps = {
    'aria-expanded': ariaExpanded,
    'aria-haspopup': ariaHasPopup,
    'aria-controls': ariaControls,
  };
  const inset = BASE_INSET_PX + level * TREE_INDENT_PX;
  const laidOut = density === 'block';
  const leadingSlot = leading && (
    <span
      className={cn(
        'relative flex shrink-0 items-center [&_svg:not([class*=size-])]:size-3.5',
        sidebar ? 'text-sidebar-icon' : 'text-muted-foreground',
        twoLine && size === 'sm' && 'h-5',
      )}
    >
      {unread && (
        <StatusDot
          tone="neutral"
          className="absolute top-1/2 -left-2 -translate-y-1/2"
        />
      )}
      {leading}
    </span>
  );
  const content = laidOut ? (
    children
  ) : (
    <>
      {disclosure && (
        <DisclosureChevron
          state={disclosure}
          className={cn(
            sidebar ? 'text-sidebar-icon' : mutedText,
            size === 'sm' && 'size-3',
          )}
        />
      )}
      {leadingSlot && tooltip ? (
        <Tooltip
          open={rowTooltip.open}
          onOpenChange={rowTooltip.setLeadingHovered}
        >
          <TooltipTrigger asChild>{leadingSlot}</TooltipTrigger>
          <TooltipContent
            side="top"
            align="start"
            panel
            className="pointer-events-none space-y-0.5 select-none"
          >
            {tooltip}
          </TooltipContent>
        </Tooltip>
      ) : (
        leadingSlot
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            'flex min-w-0 items-center gap-1.5',
            toggle && twoLine && 'pr-5',
          )}
        >
          <span
            className={cn(
              'min-w-0 flex-1 truncate',
              twoLine && (unread ? 'font-semibold' : 'font-medium'),
              sidebar && 'text-sidebar-foreground',
              heading && [
                'font-medium',
                sidebar
                  ? 'text-sidebar-muted-foreground group-hover/row:text-sidebar-foreground'
                  : 'text-muted-foreground group-hover/row:text-foreground',
              ],
            )}
          >
            {title ?? children}
          </span>
          {meta && twoLine && (
            <span
              className={cn(
                'flex shrink-0 items-center gap-1 text-ui leading-5 tabular-nums',
                mutedText,
                overlay && hiddenWhileActionsShow,
              )}
            >
              {meta}
            </span>
          )}
        </span>
        {description && twoLine && (
          <span className={cn('truncate text-2xs', mutedText)}>
            {description}
          </span>
        )}
      </span>
      {(count != null || trailing) && (
        <span
          className={cn(
            'flex shrink-0 items-center gap-1.5 text-2xs tabular-nums',
            mutedText,
            overlay && hiddenWhileActionsShow,
          )}
        >
          {count}
          {trailing}
        </span>
      )}
    </>
  );
  const layout = cn(
    'flex min-w-0 flex-1 items-center text-left',
    densityClasses[size][density],
  );
  const gridStyle: CSSProperties | undefined =
    laidOut && columns ? { gridTemplateColumns: columns } : undefined;
  return (
    <div
      data-slot="list-row"
      data-density={density}
      data-tone={tone}
      data-selected={selected ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      data-drop={dropIndicator ?? undefined}
      className={cn(
        'group/row relative flex min-w-0 items-center rounded-control transition-colors duration-fast',
        'has-[[data-list-row-title-input]]:focus-ring-within',
        tone === 'default' && [
          'text-foreground',
          (interactive || labelFor) && 'not-data-disabled:hover:bg-accent',
          'data-[state=open]:bg-accent data-selected:bg-highlight',
        ],
        sidebar && [
          'text-sidebar-foreground',
          (interactive || labelFor) &&
            'not-data-disabled:hover:bg-sidebar-row-hover',
          'data-[state=open]:bg-sidebar-row-hover',
          'data-selected:bg-sidebar-row-selected data-selected:shadow-(--sidebar-row-selected-shadow)',
        ],
        !labelFor && 'data-disabled:opacity-50',
        'data-[drop=inside]:bg-accent data-[drop=inside]:outline-1 data-[drop=inside]:-outline-offset-1 data-[drop=inside]:outline-ring',
        className,
      )}
      style={{ ...style, paddingLeft: interactive ? undefined : inset }}
      {...(interactive ? {} : disclosureProps)}
      {...props}
      onPointerEnter={(event: PointerEvent<HTMLDivElement>) => {
        onPointerEnter?.(event);
        rowTooltip.enter();
      }}
      onPointerLeave={(event: PointerEvent<HTMLDivElement>) => {
        onPointerLeave?.(event);
        rowTooltip.leave();
      }}
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        onPointerDown?.(event);
        rowTooltip.leave();
      }}
    >
      {interactive ? (
        <button
          type="button"
          disabled={disabled}
          aria-current={selected ? 'true' : undefined}
          {...disclosureProps}
          {...mainProps}
          onKeyUp={event => {
            mainProps?.onKeyUp?.(event);
            rowTooltip.keyUp(event.key, event.currentTarget);
          }}
          onBlur={event => {
            mainProps?.onBlur?.(event);
            rowTooltip.blur();
          }}
          onClick={onClick}
          style={{ paddingLeft: inset, ...gridStyle, ...mainProps?.style }}
          className={cn(
            layout,
            'focus-ring self-stretch rounded-control disabled:cursor-not-allowed',
            toggle && !twoLine ? 'pr-7' : 'pr-2',
            mainProps?.className,
          )}
        >
          {content}
        </button>
      ) : (
        <Main
          htmlFor={labelFor}
          className={cn(
            layout,
            'pr-2',
            labelFor && (disabled ? 'cursor-not-allowed' : 'cursor-pointer'),
          )}
          style={gridStyle}
        >
          {content}
        </Main>
      )}
      {actions && (
        <span
          data-slot="list-row-actions"
          className={cn(
            'flex shrink-0 items-center gap-0.5 pr-1',
            overlay
              ? [
                  'invisible absolute rounded-sm pr-0 group-focus-within/row:visible group-hover/row:visible has-[[aria-expanded=true]]:visible',
                  toggle ? 'right-6' : 'right-1',
                  !twoLine && 'top-1/2 -translate-y-1/2',
                  twoLine && 'top-1',
                  sidebar &&
                    'bg-sidebar-row-hover group-data-selected/row:bg-sidebar-row-selected',
                ]
              : actionsPlacement === 'inline' &&
                  'opacity-0 transition-opacity duration-fast group-focus-within/row:opacity-100 group-hover/row:opacity-100 group-data-selected/row:opacity-100',
          )}
        >
          {actions}
        </span>
      )}
      {toggle && (
        <span
          data-slot="list-row-toggle"
          className={cn(
            'absolute right-1 flex items-center',
            twoLine ? 'top-1 h-5' : 'top-1/2 -translate-y-1/2',
          )}
        >
          {toggle}
        </span>
      )}
      {(dropIndicator === 'before' || dropIndicator === 'after') && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute right-1 left-1 z-10 h-0.5 rounded-full bg-ring',
            dropIndicator === 'before' ? '-top-px' : '-bottom-px',
          )}
        />
      )}
    </div>
  );
}

export function ListRowIcon({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="list-row-icon"
      className={cn(
        'flex shrink-0 items-center text-muted-foreground group-data-[tone=sidebar]/row:text-sidebar-icon [&>svg]:text-current [&>svg:not([class*=size-])]:size-2.5',
        className,
      )}
      {...props}
    />
  );
}

export function ListRowTitleInput({
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, 'variant' | 'size'>) {
  return (
    <Input
      data-list-row-title-input=""
      variant="ghost"
      className={cn(
        'h-auto text-xs font-medium group-data-[tone=sidebar]/row:text-sidebar-foreground',
        className,
      )}
      {...props}
    />
  );
}
