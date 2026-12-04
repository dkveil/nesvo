import type { SessionMode } from '@nesvo/contracts';
import type { Provider } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import type { ModeChoice } from './mode-choices';
import { ModePicker } from './mode-picker';

type Props = {
  provider: Provider;
  offered: ModeChoice[];
  modeRefusals?: Partial<Record<ModeChoice, string>>;
  mode: ModeChoice;
  pendingMode: ModeChoice | null;
  disabled?: boolean;
  readOnlyReason?: string;
  onChange: (mode: ModeChoice | null) => void;
};

const FULL_ACCESS: SessionMode = 'full-access';

export function ModeSwitch({
  provider,
  offered,
  modeRefusals,
  mode,
  pendingMode,
  disabled = false,
  readOnlyReason = '',
  onChange,
}: Props) {
  const chosen = pendingMode ?? mode;
  return (
    <ModePicker
      provider={provider}
      offered={offered}
      refusals={modeRefusals}
      value={mode}
      pending={pendingMode}
      lockedReason={readOnlyReason}
      note="Applies from the next turn"
      disabled={disabled}
      size="sm"
      onChange={next =>
        onChange(next === mode && next !== FULL_ACCESS ? null : next)
      }
    >
      {mode === FULL_ACCESS &&
        chosen === FULL_ACCESS &&
        offered.includes(FULL_ACCESS) &&
        !readOnlyReason && (
          <Button
            size="sm"
            variant="outline"
            className="mx-1 mb-1"
            onClick={() => onChange(FULL_ACCESS)}
          >
            Confirm Full access again
          </Button>
        )}
    </ModePicker>
  );
}
