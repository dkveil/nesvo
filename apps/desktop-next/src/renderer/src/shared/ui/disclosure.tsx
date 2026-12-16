import { useState, type HTMLAttributes, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

type DisclosureProps = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  title: ReactNode;
  icon?: ReactNode;
  meta?: ReactNode;
  contentClassName?: string;
};

export function Disclosure({
  title,
  icon,
  meta,
  className,
  contentClassName,
  children,
  ...props
}: DisclosureProps) {
  const [expanded, setExpanded] = useState(false);
  return (
    <details
      data-slot="disclosure"
      open={expanded}
      onToggle={event => setExpanded(event.currentTarget.open)}
      className={cn('min-w-0', className)}
      {...props}
    >
      <summary
        data-state={expanded ? 'open' : 'closed'}
        className="group/disclosure focus-ring flex min-h-6 w-full min-w-0 cursor-default list-none items-center gap-1.5 rounded-control text-left text-xs leading-5 text-meta-foreground transition-colors duration-fast hover:text-muted-foreground [&::-webkit-details-marker]:hidden"
      >
        <ChevronRight
          aria-hidden="true"
          data-state={expanded ? 'open' : 'closed'}
          className="size-3.5 shrink-0 text-meta-foreground transition-transform duration-base ease-out group-hover/disclosure:text-muted-foreground data-[state=open]:rotate-90"
        />
        {icon ? (
          <span className="flex h-5 shrink-0 items-center text-meta-foreground group-hover/disclosure:text-muted-foreground [&_svg:not([class*=size-])]:size-3">
            {icon}
          </span>
        ) : null}
        <span className="flex min-w-0 flex-1 items-center gap-2">{title}</span>
        {meta ? <span className="shrink-0 text-xs">{meta}</span> : null}
      </summary>
      {expanded ? (
        <div
          className={cn(
            'overflow-hidden text-xs text-muted-foreground',
            contentClassName,
          )}
        >
          {children}
        </div>
      ) : null}
    </details>
  );
}
