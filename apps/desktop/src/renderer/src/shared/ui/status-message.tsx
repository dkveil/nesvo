import type { ComponentProps, ReactNode } from 'react';
import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Spinner } from '@/shared/ui/spinner';

type StatusTone = 'info' | 'error' | 'warning' | 'success' | 'loading';

const layouts = {
  'full-row': 'col-span-full',
  inset: 'px-2',
  compact: 'px-2 py-1',
  padded: 'p-3',
  roomy: 'p-6',
  fill: 'flex-1',
} as const;

type StatusMessageProps = Omit<ComponentProps<'div'>, 'role' | 'title'> & {
  tone?: StatusTone;
  variant?: 'inline' | 'notice';
  icon?: boolean;
  layout?: keyof typeof layouts;
  title?: ReactNode;
  actions?: ReactNode;
  announce?: 'assertive';
};

const icons = {
  info: Info,
  error: CircleX,
  warning: TriangleAlert,
  success: CircleCheck,
} as const;

const toneText: Record<StatusTone, string> = {
  info: 'text-muted-foreground',
  loading: 'text-muted-foreground',
  error: 'text-error-foreground',
  warning: 'text-warning-foreground',
  success: 'text-success-foreground',
};

export const StatusMessage = ({
  tone = 'info',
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
  const notice = variant === 'notice';
  return (
    <div
      data-slot="status-message"
      data-tone={tone}
      role={tone === 'error' || announce === 'assertive' ? 'alert' : 'status'}
      className={cn(
        'flex min-w-0 items-start gap-1.5 [overflow-wrap:anywhere]',
        actions && 'flex-wrap',
        notice
          ? [
              'gap-2 rounded-control px-3 py-2 text-xs leading-5 text-muted-foreground',
              tone !== 'info' && tone !== 'loading' && 'bg-accent',
            ]
          : ['text-2xs leading-4', toneText[tone]],
        layout && layouts[layout],
        className,
      )}
      {...props}
    >
      {icon && tone === 'loading' && (
        <Spinner className={cn('mt-px', notice ? 'mt-0.5' : 'size-3')} />
      )}
      {icon && Icon && (
        <Icon
          aria-hidden="true"
          className={cn(
            'shrink-0',
            notice ? 'mt-0.5 size-3.5' : 'mt-0.5 size-3',
            notice && tone !== 'info' && toneText[tone],
          )}
        />
      )}
      <div className={cn('min-w-0', actions ? 'grow basis-48' : 'flex-1')}>
        {title && <div className="font-medium text-foreground">{title}</div>}
        {children}
      </div>
      {actions && (
        <div className="flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5 self-center">
          {actions}
        </div>
      )}
    </div>
  );
};

export type { StatusTone };
