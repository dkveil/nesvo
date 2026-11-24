import type { ReactNode } from 'react';
import { CircleHelp, CircleX, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { IconButton } from '@/shared/ui/icon-button';
import { Label } from '@/shared/ui/label';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

type FieldMessage = { severity: 'error' | 'warning'; message: string };

type FieldMessagesProps = { id: string; messages: FieldMessage[] };

export function FieldMessages({ id, messages }: FieldMessagesProps) {
  if (!messages.length) return null;
  return (
    <ul id={id} className="space-y-0.5">
      {messages.map(entry => {
        const error = entry.severity === 'error';
        const Icon = error ? CircleX : TriangleAlert;
        return (
          <li
            key={`${entry.severity}:${entry.message}`}
            className={cn(
              'flex items-start gap-1.5 text-2xs leading-4 [overflow-wrap:anywhere]',
              error ? 'text-error-foreground' : 'text-warning-foreground',
            )}
          >
            <Icon
              role="img"
              aria-label={error ? 'Error' : 'Warning'}
              className="mt-0.5 size-3 shrink-0"
            />
            <span className="min-w-0 flex-1">{entry.message}</span>
          </li>
        );
      })}
    </ul>
  );
}

type FieldLabelProps = {
  id: string;
  as?: 'label' | 'span';
  children: ReactNode;
};

export function FieldLabel({ id, as = 'label', children }: FieldLabelProps) {
  const className = 'text-2xs leading-4 font-medium text-muted-foreground';
  return as === 'label' ? (
    <Label htmlFor={id} className={className}>
      {children}
    </Label>
  ) : (
    <span id={`${id}-label`} className={className}>
      {children}
    </span>
  );
}

type FieldTipProps = { id: string; label: string; children: ReactNode };

function FieldTip({ id, label, children }: FieldTipProps) {
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <IconButton
            size={16}
            shape="round"
            tooltip={false}
            label={`About ${label}`}
            className="text-subtle-foreground"
          >
            <CircleHelp />
          </IconButton>
        </TooltipTrigger>
        <TooltipContent variant="panel" side="top" align="start">
          {children}
        </TooltipContent>
      </Tooltip>
      <span id={`${id}-hint`} className="sr-only">
        {children}
      </span>
    </>
  );
}

type FieldProps = {
  id: string;
  label: string;
  hint?: ReactNode;
  tip?: ReactNode;
  messages?: FieldMessage[];
  aside?: ReactNode;
  as?: 'label' | 'span';
  layout?: 'stacked' | 'inline' | 'switch';
  className?: string;
  children: ReactNode;
};

export function Field({
  id,
  label,
  hint,
  tip,
  messages = [],
  aside,
  as = 'label',
  layout = 'stacked',
  className,
  children,
}: FieldProps) {
  const name = (
    <FieldLabel id={id} as={as}>
      {label}
    </FieldLabel>
  );
  const caption = tip ? (
    <span className="flex min-w-0 items-center gap-1">
      {name}
      <FieldTip id={id} label={label}>
        {tip}
      </FieldTip>
    </span>
  ) : (
    name
  );
  const notes = (
    <>
      {hint && (
        <p
          id={`${id}-hint`}
          className="text-2xs leading-4 text-subtle-foreground"
        >
          {hint}
        </p>
      )}
      <FieldMessages id={`${id}-messages`} messages={messages} />
    </>
  );
  if (layout === 'switch')
    return (
      <div
        data-slot="field"
        data-field={id}
        className={cn(
          'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1',
          className,
        )}
      >
        <div className="flex min-h-7 min-w-0 items-center gap-2">
          {caption}
          {aside}
        </div>
        <div className="flex justify-end">{children}</div>
        {(hint || messages.length > 0) && (
          <div className="col-span-2 min-w-0 space-y-1">{notes}</div>
        )}
      </div>
    );
  return (
    <div
      data-slot="field"
      data-field={id}
      className={cn(
        layout === 'stacked' && 'space-y-1',
        layout === 'inline' &&
          'grid grid-cols-[minmax(6rem,10rem)_1fr] items-start gap-x-3 gap-y-1',
        className,
      )}
    >
      <div
        className={cn(
          'flex min-h-4 items-center justify-between gap-2',
          layout === 'inline' && 'min-h-7',
        )}
      >
        {caption}
        {aside}
      </div>
      <div className="min-w-0 space-y-1 [&>:has(+select[aria-hidden]:last-child)]:mb-0">
        {children}
        {notes}
      </div>
    </div>
  );
}

export type { FieldMessage };
