import { useState, type ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';

type MessageBubbleProps = ComponentProps<'div'> & {
  queued?: boolean;
  clamp?: boolean;
};

const bubbleWidth = 'max-w-[85%] min-w-0';

export function MessageBubble({
  queued = false,
  clamp = false,
  className,
  children,
  ...props
}: MessageBubbleProps) {
  const [expanded, setExpanded] = useState(false);
  const bubble = (
    <div
      data-slot="message-bubble"
      data-queued={queued ? '' : undefined}
      className={cn(
        'rounded-composer px-3.5 py-2 text-ui leading-relaxed',
        queued ? 'border border-dashed' : 'bg-message-surface',
        !clamp && bubbleWidth,
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
  if (!clamp) return bubble;
  return (
    <div className={cn('flex flex-col items-end gap-1', bubbleWidth)}>
      <div
        className={cn(
          'relative w-full',
          !expanded && 'max-h-48 overflow-hidden',
        )}
      >
        {bubble}
        {!expanded && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 rounded-b-composer bg-linear-to-t from-message-surface to-transparent"
          />
        )}
      </div>
      <Button
        type="button"
        variant="quiet"
        size="xs"
        aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}
      >
        {expanded ? 'Show less' : 'Show more'}
      </Button>
    </div>
  );
}

type MessageFrameProps = ComponentProps<'article'> & {
  operator?: boolean;
  deferred?: boolean;
};

export function MessageFrame({
  operator = false,
  deferred = false,
  className,
  ...props
}: MessageFrameProps) {
  return (
    <article
      data-slot="message-frame"
      className={cn(
        'group/message space-y-2 rounded-control',
        operator && 'flex flex-col items-end',
        deferred && 'content-visibility-auto',
        className,
      )}
      {...props}
    />
  );
}

export function MessageActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="message-actions"
      className={cn(
        'flex items-center opacity-0 transition-opacity duration-base ease-out group-hover/message:opacity-100 focus-within:opacity-100',
        className,
      )}
      {...props}
    />
  );
}
