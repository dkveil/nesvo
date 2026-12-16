import type { ProviderId, SessionMode } from '@nesvo/contracts-next';
import {
  ListChecks,
  Lock,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  type LucideProps,
} from 'lucide-react';

type ModeIconProps = LucideProps & {
  provider: ProviderId;
  mode: SessionMode;
};

export function ModeIcon({ provider, mode, ...props }: ModeIconProps) {
  if (mode === 'full-access') return <ShieldAlert {...props} />;
  if (mode === 'auto') return <Sparkles {...props} />;
  if (mode === 'supervised') return <ShieldCheck {...props} />;
  if (mode === 'accept-edits') return <Pencil {...props} />;
  return provider === 'claude' ? (
    <ListChecks {...props} />
  ) : (
    <Lock {...props} />
  );
}
