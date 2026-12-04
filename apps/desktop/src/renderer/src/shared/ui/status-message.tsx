import type { ComponentProps, ReactNode } from 'react';
import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Spinner } from '@/shared/ui/spinner';

import { toneText, type Tone } from '@/entities/status/tone';

const layouts = {
  compact: 'px-2 py-1',
  padded: 'p-3',
} as const;

type StatusMessageProps = Omit<ComponentProps<'div'>, 'role' | 'title'> & {
  tone?: Tone | 'loading';
  variant?: 'inline' | 'notice' | 'meta';
  icon?: boolean;
  layout?: keyof typeof layouts;
  title?: ReactNode;
  actions?: ReactNode;
  announce?: 'assertive';
};

const icons = {
  neutral: Info,
  info: Info,
  error: CircleX,
  warning: TriangleAlert,
  success: CircleCheck,
} as const;

export const StatusMessage = ({
  tone = 'neutral',
  variant = 'inline',
  icon = true,
  layout,
  title,
  actions,
  announce,
  className,
  children,
  ...props
}: StatusMessageProps) => {
  const Icon = tone === 'loading' ? null : icons[tone];
  const textColor = toneText[tone === 'loading' ? 'neutral' : tone];
  const notice = variant === 'notice';
  const meta = variant === 'meta';
  const quietTone = tone === 'neutral' || tone === 'info' || tone === 'loading';
  const stacked = !!(title && actions);
  return (
    <div
      data-slot="status-message"
      data-tone={tone}
      role={tone === 'error' || announce === 'assertive' ? 'alert' : 'status'}
      className={cn(
        'flex min-w-0 items-start gap-1.5 [overflow-wrap:anywhere]',
        actions && !stacked && 'flex-wrap',
        notice
          ? [
              'gap-2 rounded-control px-3 py-2 text-xs leading-5 text-muted-foreground',
              tone !== 'neutral' &&
                tone !== 'info' &&
                tone !== 'loading' &&
                'bg-accent',
            ]
          : meta
            ? 'text-xs leading-5 text-meta-foreground'
            : ['text-2xs leading-4', textColor],
        layout && layouts[layout],
        className,
      )}
      {...props}
    >
      {icon && tone === 'loading' && (
        <Spinner
          className={cn('mt-px', notice ? 'mt-0.5' : 'size-3', meta && 'mt-1')}
        />
      )}
      {icon && Icon && (
        <Icon
          aria-hidden="true"
          className={cn(
            'shrink-0',
            notice ? 'mt-0.5 size-3.5' : 'mt-0.5 size-3',
            notice && textColor,
            meta && ['mt-1', !quietTone && textColor],
          )}
        />
      )}
      <div
        className={cn(
          'min-w-0',
          actions && !stacked ? 'grow basis-48' : 'flex-1',
        )}
      >
        {title && (
          <div
            className={cn(
              'font-medium',
              meta ? 'text-muted-foreground' : 'text-foreground',
            )}
          >
            {title}
          </div>
        )}
        {children}
        {stacked && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            {actions}
          </div>
        )}
      </div>
      {actions && !stacked && (
        <div className="flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5 self-center">
          {actions}
        </div>
      )}
    </div>
  );
};
