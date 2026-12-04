import { ListChecks, type LucideProps } from 'lucide-react';
import { ModeIcon } from '@/entities/session';
import type { ModeChoice } from './mode-choices';

export function ModeChoiceIcon({
  choice,
  ...props
}: LucideProps & { choice: ModeChoice }) {
  return choice === 'plan' ? (
    <ListChecks {...props} />
  ) : (
    <ModeIcon {...props} mode={choice} />
  );
}
