import type { ComponentProps, ReactNode } from 'react';
import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { toneText, type Tone } from '@/shared/lib/tone';
import { Spinner } from './spinner';

type StatusMessageProps = Omit<ComponentProps<'div'>, 'title'> & {
  tone?: Tone | 'loading';
  variant?: 'inline' | 'notice' | 'meta';
  icon?: boolean;
  title?: ReactNode;
  actions?: ReactNode;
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
  title,
  actions,
  role,
  className,
  children,
  ...props
}: StatusMessageProps) => {
  const Icon = tone === 'loading' ? null : icons[tone];
  const textColor = toneText[tone === 'loading' ? 'neutral' : tone];
  const notice = variant === 'notice';
  const meta = variant === 'meta';
  const quietTone = tone === 'neutral' || tone === 'info' || tone === 'loading';
  return (
    <div
      data-slot="status-message"
      data-tone={tone}
      role={role ?? (tone === 'error' ? 'alert' : 'status')}
      className={cn(
        'flex min-w-0 items-start gap-1.5 [overflow-wrap:anywhere]',
        notice
          ? [
              'gap-2 rounded-control px-3 py-2 text-xs leading-5 text-muted-foreground',
              !quietTone && 'bg-accent',
            ]
          : meta
            ? 'text-xs leading-5 text-meta-foreground'
            : ['text-2xs leading-4', textColor],
        className,
      )}
      {...props}
    >
      {icon && tone === 'loading' ? (
        <Spinner className={cn(notice ? 'mt-0.5' : 'mt-px size-3')} />
      ) : null}
      {icon && Icon ? (
        <Icon
          aria-hidden="true"
          className={cn(
            'shrink-0',
            notice ? 'mt-0.5 size-3.5' : 'mt-0.5 size-3',
            notice && textColor,
            meta && ['mt-1', !quietTone && textColor],
          )}
        />
      ) : null}
      <div className="min-w-0 flex-1">
        {title ? (
          <div
            className={cn(
              'font-medium',
              meta ? 'text-muted-foreground' : 'text-foreground',
            )}
          >
            {title}
          </div>
        ) : null}
        {children}
      </div>
      {actions ? (
        <div className="flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5 self-center">
          {actions}
        </div>
      ) : null}
    </div>
  );
};
