import {
  modeLabel,
  type ProviderId,
  type SessionMode,
} from '@nesvo/contracts-next';
import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui/badge';
import { HelperText } from '@/shared/ui/helper-text';
import { KeyCombo } from '@/shared/ui/kbd';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { ModeIcon } from './mode-icon';

const MODE_CYCLE_SHORTCUT = 'Shift Tab';

export function ModePicker({
  provider,
  modes,
  value,
  onChange,
  disabled,
}: {
  provider: ProviderId;
  modes: SessionMode[];
  value: SessionMode;
  onChange: (mode: SessionMode) => void;
  disabled?: boolean;
}) {
  const isFullAccess = value === 'full-access';
  return (
    <Select
      value={value}
      onValueChange={next => onChange(next as SessionMode)}
      disabled={disabled}
    >
      <SelectTrigger aria-label="Mode" data-mode={value} className="max-w-56">
        <SelectValue>
          <ModeIcon
            provider={provider}
            mode={value}
            aria-hidden="true"
            className={cn(isFullAccess && 'text-warning-foreground')}
          />
          {isFullAccess ? (
            <Badge tone="warning">{modeLabel(provider, value)}</Badge>
          ) : (
            <span className="truncate">{modeLabel(provider, value)}</span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        align="start"
        className="min-w-56"
        header="Mode"
        footer={
          <>
            <HelperText className="truncate">Cycle modes</HelperText>
            <KeyCombo keys={MODE_CYCLE_SHORTCUT} />
          </>
        }
      >
        {modes.map(mode => (
          <SelectItem
            key={mode}
            value={mode}
            data-mode={mode}
            icon={
              <ModeIcon
                provider={provider}
                mode={mode}
                aria-hidden="true"
                className={cn(
                  mode === 'full-access' && 'text-warning-foreground',
                )}
              />
            }
          >
            {modeLabel(provider, mode)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
