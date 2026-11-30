import type { ComponentProps, ReactNode } from 'react';
import type { Computer } from '@nesvo/contracts';
import { Cloud, Monitor, type LucideProps } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { StatusDot } from '@/shared/ui/status-dot';
import type { Tone } from '@/entities/status/tone';
import { computerStatusLabels } from './computer-options';

type ComputerGlyphProps = Omit<LucideProps, 'ref'> & {
  remote?: boolean;
};

export function ComputerGlyph({
  remote = false,
  className,
  ...props
}: ComputerGlyphProps) {
  const Glyph = remote ? Cloud : Monitor;
  return (
    <Glyph
      aria-hidden="true"
      className={cn('size-3.5 shrink-0', className)}
      {...props}
    />
  );
}

const statusLooks: Record<
  Computer['status'],
  { tone: Tone; variant: 'solid' | 'hollow' | 'spinner' }
> = {
  connected: { tone: 'success', variant: 'solid' },
  connecting: { tone: 'info', variant: 'spinner' },
  syncing: { tone: 'info', variant: 'spinner' },
  disconnected: { tone: 'neutral', variant: 'hollow' },
  incompatible: { tone: 'warning', variant: 'solid' },
  error: { tone: 'error', variant: 'solid' },
};

type ComputerStatusProps = Omit<ComponentProps<'span'>, 'children'> & {
  status: Computer['status'];
  hideConnected?: boolean;
  children?: ReactNode;
};

export function ComputerStatus({
  status,
  hideConnected = false,
  className,
  children,
  ...props
}: ComputerStatusProps) {
  if (hideConnected && status === 'connected') return null;
  const look = statusLooks[status];
  return (
    <span
      data-slot="computer-status"
      data-status={status}
      className={cn(
        'inline-flex min-w-0 items-center gap-1.5 text-2xs text-muted-foreground',
        className,
      )}
      {...props}
    >
      <StatusDot tone={look.tone} variant={look.variant} />
      <span className="truncate">
        {computerStatusLabels[status]}
        {children}
      </span>
    </span>
  );
}
