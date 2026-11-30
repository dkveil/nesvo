import type { ComponentProps } from 'react';
import {
  Circle,
  CircleCheck,
  CircleDot,
  CircleX,
  Info,
  LoaderCircle,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { statusTones, toneText, type StatusKind } from './tone';

const statusIcons: Record<StatusKind, LucideIcon> = {
  success: CircleCheck,
  error: CircleX,
  warning: TriangleAlert,
  info: Info,
  pending: CircleDot,
  running: LoaderCircle,
  idle: Circle,
};

type StatusIconProps = Omit<ComponentProps<'svg'>, 'children'> & {
  status: StatusKind;
  label?: string;
};

export function StatusIcon({
  status,
  label,
  className,
  ...props
}: StatusIconProps) {
  const Icon = statusIcons[status];
  return (
    <Icon
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        'size-3 shrink-0',
        toneText[statusTones[status]],
        status === 'running' && 'animate-spin',
        className,
      )}
      {...props}
    >
      {label && <title>{label}</title>}
    </Icon>
  );
}
