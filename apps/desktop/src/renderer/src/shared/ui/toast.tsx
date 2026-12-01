import { useEffect, useId, type ComponentProps, type ReactNode } from 'react';
import { toast } from 'sonner';
import { CircleCheck, CircleX, Info, X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';
import { IconButton } from '@/shared/ui/icon-button';
import { Spinner } from '@/shared/ui/spinner';

import type { Tone } from '@/entities/status/tone';

type ToastAction = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
};

type ToastProps = Omit<ComponentProps<'div'>, 'title'> & {
  tone?: Exclude<Tone, 'neutral' | 'warning'> | 'loading';
  title: ReactNode;
  description?: ReactNode;
  action?: ToastAction;
  onDismiss?: () => void;
  dismissLabel?: string;
  toasterId?: string;
};

const icons = {
  info: Info,
  success: CircleCheck,
  error: CircleX,
} as const;

const iconTone: Record<NonNullable<ToastProps['tone']>, string> = {
  info: 'text-muted-foreground',
  loading: 'text-muted-foreground',
  success: 'text-success-foreground',
  error: 'text-error-foreground',
};

const TOAST_BOTTOM_OFFSET_PX = 16;
const COMPOSER_GAP_PX = 8;
const BOTTOM_COMPOSER_REACH_PX = 48;

const clearComposer = () => {
  const tops = [
    ...document.querySelectorAll<HTMLElement>(
      '.glass-composer[data-variant=default]',
    ),
  ]
    .map(composer => composer.getBoundingClientRect())
    .filter(
      rect =>
        rect.height > 0 &&
        rect.bottom > window.innerHeight - BOTTOM_COMPOSER_REACH_PX,
    )
    .map(rect => rect.top);
  const offset = tops.length
    ? Math.max(
        TOAST_BOTTOM_OFFSET_PX,
        window.innerHeight - Math.min(...tops) + COMPOSER_GAP_PX,
      )
    : TOAST_BOTTOM_OFFSET_PX;
  document.documentElement.style.setProperty(
    '--toast-bottom-offset',
    `${offset}px`,
  );
};

export function Toast({ toasterId, ...props }: ToastProps) {
  const id = useId();
  useEffect(() => {
    clearComposer();
    toast.custom(() => <ToastContent {...props} />, {
      id,
      toasterId,
      duration: Infinity,
      dismissible: false,
    });
  }, [id, props, toasterId]);
  useEffect(() => {
    return () => {
      toast.dismiss(id);
    };
  }, [id]);
  return null;
}

function ToastContent({
  tone = 'info',
  title,
  description,
  action,
  onDismiss,
  dismissLabel = 'Dismiss',
  className,
  ...props
}: Omit<ToastProps, 'toasterId'>) {
  const Icon = tone === 'loading' ? null : icons[tone];
  return (
    <div
      data-slot="toast"
      data-tone={tone}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={cn(
        'flex w-full min-w-0 items-center gap-2 rounded-surface border bg-popover py-1.5 pr-1.5 pl-3 text-ui shadow-lg',
        className,
      )}
      {...props}
    >
      {tone === 'loading' && <Spinner className="shrink-0" />}
      {Icon && (
        <Icon
          aria-hidden="true"
          className={cn('size-4 shrink-0', iconTone[tone])}
        />
      )}
      <div className="min-w-0 flex-1 py-0.5">
        <p className="truncate text-foreground">{title}</p>
        {description && <p className="helper-text truncate">{description}</p>}
      </div>
      {action && (
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0"
          disabled={action.disabled}
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      )}
      {onDismiss && (
        <IconButton
          label={dismissLabel}
          size={24}
          className="shrink-0"
          onClick={onDismiss}
        >
          <X />
        </IconButton>
      )}
    </div>
  );
}
