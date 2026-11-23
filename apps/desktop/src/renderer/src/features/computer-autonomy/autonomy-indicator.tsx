import { computerAutonomyLevelLabels } from '@nesvo/contracts';
import { ShieldAlert, Zap } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { IconButton } from '@/shared/ui/icon-button';
import type { AutonomyView } from './use-computer-autonomy';

type AutonomyIndicatorProps = {
  view: AutonomyView | null;
  computerName: string;
  onOpen: () => void;
};

export function AutonomyIndicator({
  view,
  computerName,
  onOpen,
}: AutonomyIndicatorProps) {
  if (!view || view.autonomy.level === 'ask') return null;
  const { autonomy, live } = view;
  const full = autonomy.level === 'full';
  const resolved = autonomy.resolvedToday;
  return (
    <IconButton
      size={32}
      tone="sidebar"
      tooltipSide="right"
      data-autonomy-level={autonomy.level}
      label={`Autonomy on ${computerName}: ${computerAutonomyLevelLabels[autonomy.level]}${live ? '' : ' (last known, offline)'} · ${resolved} resolved today`}
      className={cn(
        full
          ? 'text-warning-foreground enabled:hover:text-warning-foreground'
          : 'text-info-foreground enabled:hover:text-info-foreground',
        !live && 'opacity-60',
      )}
      onClick={onOpen}
    >
      {full ? <ShieldAlert /> : <Zap />}
    </IconButton>
  );
}
