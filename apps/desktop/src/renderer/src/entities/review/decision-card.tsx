import { Fragment, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ArrowUpRight,
  Bot,
  FileCheck2,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { DecisionRow } from './decision-row';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';

type DecisionKind = 'operation' | 'worker' | 'result';

const kindIcons: Record<DecisionKind, LucideIcon> = {
  operation: ShieldCheck,
  worker: Bot,
  result: FileCheck2,
};

type DecisionCardProps = Omit<
  ComponentProps<'article'>,
  'title' | 'summary'
> & {
  kind?: DecisionKind;
  openLabel?: string;
  title: string;
  onOpen?: () => void;
  location?: string;
  typeLabel?: string;
  why?: string;
  summary?: string;
  fullSummary?: string;
  hideSummaryWhenExpanded?: boolean;
  meta?: (ReactNode | false)[];
  details?: ReactNode;
  detailsBelow?: boolean;
  detailsLabel?: string;
  detailsOpen?: boolean;
  onDetailsOpenChange?: (open: boolean) => void;
  nested?: boolean;
};

export function DecisionCard({
  kind,
  title,
  onOpen,
  location,
  typeLabel,
  why,
  summary,
  fullSummary,
  hideSummaryWhenExpanded = false,
  meta,
  details,
  detailsBelow = false,
  detailsLabel = 'Details',
  detailsOpen,
  onDetailsOpenChange,
  nested = false,
  children,
  openLabel = `Open session: ${title}`,
  className,
  ...props
}: DecisionCardProps) {
  const KindIcon = kind && kindIcons[kind];
  const [uncontrolled, setUncontrolled] = useState(false);
  const open = detailsOpen ?? uncontrolled;
  const toggle = () => {
    setUncontrolled(!open);
    onDetailsOpenChange?.(!open);
  };
  const parts: ReactNode[] = [
    why && <span className="shrink-0">{why}</span>,
    summary && (!open || !hideSummaryWhenExpanded) && (
      <span className="min-w-0 truncate" title={fullSummary ?? summary}>
        {summary}
      </span>
    ),
    ...(meta ?? [])
      .filter(Boolean)
      .map(fact => <span className="flex shrink-0 items-center">{fact}</span>),
    details && (
      <Button
        variant="quiet"
        size="inline"
        className="shrink-0 text-xs"
        aria-expanded={open}
        onClick={toggle}
      >
        {open ? 'Hide' : detailsLabel}
      </Button>
    ),
  ].filter(Boolean);
  return (
    <article
      {...props}
      data-decision-kind={kind}
      className={cn('@container/inbox-item', className)}
    >
      <DecisionRow
        className={cn(
          '@max-[520px]/inbox-item:[&>div]:flex! @max-[520px]/inbox-item:[&>div]:flex-col @max-[520px]/inbox-item:[&>div]:items-stretch! @max-[520px]/inbox-item:[&_[data-inbox-actions]]:justify-start!',
          nested && '[&>div]:py-1',
        )}
        heading={
          <>
            {(KindIcon || typeLabel) && (
              <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                {KindIcon && (
                  <KindIcon
                    aria-hidden="true"
                    className={cn(
                      'size-3.5',
                      kind === 'operation' && 'text-warning-foreground',
                      kind === 'worker' && 'text-info-foreground',
                      kind === 'result' && 'text-success-foreground',
                    )}
                  />
                )}
                {typeLabel}
              </span>
            )}
            {onOpen ? (
              <Button
                variant="link"
                size="inline"
                className="max-w-full min-w-0 justify-start text-ui"
                aria-label={openLabel}
                onClick={onOpen}
              >
                <span className="truncate">{title}</span>
                <ArrowUpRight className="size-3 text-muted-foreground" />
              </Button>
            ) : (
              <p
                className={cn(
                  'min-w-0 truncate text-ui',
                  !nested && 'font-medium',
                )}
                title={title}
              >
                {title}
              </p>
            )}
            {location && (
              <span className="shrink-0 text-muted-foreground">{location}</span>
            )}
          </>
        }
        details={
          <>
            {parts.length > 0 && (
              <div
                data-inbox-sentence=""
                className="flex min-w-0 items-center gap-x-1 text-xs leading-5 text-muted-foreground"
              >
                {parts.map((part, index) => (
                  <Fragment key={index}>
                    {index > 0 && <span aria-hidden="true">·</span>}
                    {part}
                  </Fragment>
                ))}
              </div>
            )}
            {details && open && !detailsBelow && (
              <div data-inbox-details="" className="min-w-0 pt-1 pb-0.5">
                {details}
              </div>
            )}
          </>
        }
      >
        {children}
      </DecisionRow>
    </article>
  );
}
