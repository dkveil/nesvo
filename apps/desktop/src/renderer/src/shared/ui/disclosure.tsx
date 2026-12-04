import { useState, type HTMLAttributes, type ReactNode } from 'react';
import { DisclosureChevron } from '@/shared/ui/disclosure-chevron';
import { cn } from '@/shared/lib/cn';
import { Collapsible } from 'radix-ui';

type DisclosureTone = 'default' | 'muted' | 'meta';

type DisclosureRowProps = {
  title: ReactNode;
  meta?: ReactNode;
  description?: ReactNode;
};

type DisclosureProps = Omit<HTMLAttributes<HTMLElement>, 'title' | 'onToggle'> &
  DisclosureRowProps & {
    mode?: 'default' | 'native';
    icon?: ReactNode;
    open?: boolean;
    defaultOpen?: boolean;
    lazyContent?: boolean;
    onOpenChange?: (open: boolean) => void;
    triggerLabel?: string;
    triggerTone?: DisclosureTone;
    contentClassName?: string;
  };

const triggerClass =
  'group/disclosure focus-ring flex min-h-7 w-full min-w-0 items-center gap-1.5 rounded-control text-left text-ui text-foreground transition-colors duration-fast';

const mutedTriggerClass =
  'text-xs leading-5 font-normal text-muted-foreground hover:text-foreground';

const metaTriggerClass =
  'min-h-6 text-xs leading-5 font-normal text-meta-foreground hover:text-muted-foreground';

const contentClass = 'overflow-hidden text-xs text-muted-foreground';

function DisclosureRow({
  title,
  meta,
  icon,
  description,
  expanded,
  tone,
}: DisclosureRowProps & {
  icon?: ReactNode;
  expanded: boolean;
  tone: DisclosureTone;
}) {
  const quiet = tone === 'meta';
  return (
    <>
      <DisclosureChevron
        state={expanded ? 'open' : 'closed'}
        className={cn(
          'transition-colors duration-fast',
          quiet
            ? 'text-meta-foreground group-hover/disclosure:text-muted-foreground'
            : 'text-muted-foreground group-hover/disclosure:text-foreground',
          description && 'mt-1.75 self-start',
        )}
      />
      {icon && (
        <span
          className={cn(
            'flex h-5 shrink-0 items-center',
            quiet
              ? 'text-meta-foreground group-hover/disclosure:text-muted-foreground [&_svg:not([class*=size-])]:size-3'
              : 'text-muted-foreground [&_svg:not([class*=size-])]:size-3.5',
            description && 'mt-1 self-start',
          )}
        >
          {icon}
        </span>
      )}
      <span
        className={cn('flex min-w-0 flex-1 flex-col', description && 'py-1')}
      >
        <span className="truncate">{title}</span>
        {description && (
          <span className="flex flex-col text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]">
            {typeof description === 'string' ? (
              <span className="line-clamp-2">{description}</span>
            ) : (
              description
            )}
          </span>
        )}
      </span>
      {meta && (
        <span
          className={cn(
            'shrink-0 tabular-nums',
            quiet ? 'text-xs' : 'text-2xs text-muted-foreground',
            description && 'mt-1 self-start leading-5',
          )}
        >
          {meta}
        </span>
      )}
    </>
  );
}

export function Disclosure({
  title,
  meta,
  icon,
  description,
  triggerLabel,
  triggerTone = 'default',
  mode = 'default',
  open,
  defaultOpen = false,
  lazyContent = false,
  onOpenChange,
  className,
  contentClassName,
  children,
  ...props
}: DisclosureProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultOpen);
  const expanded = open ?? uncontrolled;
  const onToggle = (next: boolean) => {
    if (next === expanded) return;
    setUncontrolled(next);
    onOpenChange?.(next);
  };
  const rootProps = {
    'data-slot': 'disclosure',
    className: cn('min-w-0', className),
    ...props,
  };
  const triggerProps = {
    'aria-label': triggerLabel,
    className: cn(
      triggerClass,
      triggerTone === 'muted' && mutedTriggerClass,
      triggerTone === 'meta' && metaTriggerClass,
    ),
  };
  const content = cn(contentClass, contentClassName);
  const row = (
    <DisclosureRow
      title={title}
      expanded={expanded}
      meta={meta}
      icon={icon}
      description={description}
      tone={triggerTone}
    />
  );
  if (mode === 'native') {
    return (
      <details
        {...rootProps}
        open={expanded}
        onToggle={event => onToggle(event.currentTarget.open)}
      >
        <summary
          {...triggerProps}
          data-state={expanded ? 'open' : 'closed'}
          className={cn(
            triggerProps.className,
            'cursor-default list-none [&::-webkit-details-marker]:hidden',
          )}
        >
          {row}
        </summary>
        {(!lazyContent || expanded) && (
          <div className={content}>{children}</div>
        )}
      </details>
    );
  }
  return (
    <Collapsible.Root {...rootProps} open={expanded} onOpenChange={onToggle}>
      <Collapsible.Trigger {...triggerProps}>{row}</Collapsible.Trigger>
      <Collapsible.Content className={content}>{children}</Collapsible.Content>
    </Collapsible.Root>
  );
}
