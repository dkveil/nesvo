import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { formatDateTime } from '@/shared/lib/format-date';
import {
  formatCountdown,
  formatRelativeTime,
} from '@/shared/lib/relative-time';
import { useSharedNow } from '@/shared/lib/use-now';
import { Hint } from '@/shared/ui/tooltip';

type RelativeTimeProps = Omit<ComponentProps<'time'>, 'children'> & {
  at: string;
  now?: number;
  prefix?: string;
  ago?: boolean;
  countdown?: boolean;
  hint?: boolean;
  focusable?: boolean;
  children?: ReactNode;
};

const agoLabel = (relative: string) =>
  relative === 'now' ? 'just now' : `${relative} ago`;

const elapsedLabel = (at: string, now: number, ago: boolean) => {
  const relative = formatRelativeTime(at, now);
  return relative && ago ? agoLabel(relative) : relative;
};

export function RelativeTime({
  at,
  now,
  prefix,
  ago = false,
  countdown = false,
  hint = true,
  focusable = false,
  className,
  children,
  ...props
}: RelativeTimeProps) {
  const sharedNow = useSharedNow();
  const current = now ?? sharedNow;
  const label =
    children ??
    (countdown ? formatCountdown(at, current) : elapsedLabel(at, current, ago));
  const time = (
    <time
      dateTime={at}
      tabIndex={focusable ? 0 : undefined}
      className={cn(
        'tabular-nums',
        focusable && 'focus-ring rounded-control',
        className,
      )}
      {...props}
    >
      {prefix ? (
        <>
          {prefix} {label}
        </>
      ) : (
        label
      )}
    </time>
  );
  return hint ? <Hint label={formatDateTime(at)}>{time}</Hint> : time;
}
