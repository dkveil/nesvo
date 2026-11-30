import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import { formatDateTime } from '@/shared/lib/format-date';
import { formatRelativeTime } from '@/shared/lib/relative-time';
import { useSharedNow } from '@/shared/lib/use-now';
import { Hint } from '@/shared/ui/tooltip';

type RelativeTimeProps = Omit<ComponentProps<'time'>, 'children'> & {
  at: string;
  now?: number;
  prefix?: string;
  ago?: boolean;
  hint?: boolean;
};

const agoLabel = (relative: string) =>
  relative === 'now' ? 'just now' : `${relative} ago`;

export function RelativeTime({
  at,
  now,
  prefix,
  ago = false,
  hint = true,
  className,
  ...props
}: RelativeTimeProps) {
  const sharedNow = useSharedNow();
  const relative = formatRelativeTime(at, now ?? sharedNow);
  const label = relative && ago ? agoLabel(relative) : relative;
  const time = (
    <time dateTime={at} className={cn('tabular-nums', className)} {...props}>
      {prefix ? `${prefix} ${label}` : label}
    </time>
  );
  return hint ? <Hint label={formatDateTime(at)}>{time}</Hint> : time;
}
