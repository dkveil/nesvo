import {
  modeLabel,
  type ProviderId,
  type SessionMode,
} from '@nesvo/contracts-next';
import { ShieldAlertIcon } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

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
  return (
    <Select
      value={value}
      onValueChange={next => onChange(next as SessionMode)}
      disabled={disabled}
    >
      <SelectTrigger
        aria-label="Mode"
        title="Permission mode (Shift+Tab cycles)"
        className="h-7 w-auto gap-1.5 border-0 text-xs text-muted-foreground"
      >
        {value === 'full-access' ? (
          <ShieldAlertIcon className="size-3.5 text-error-foreground" />
        ) : null}
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {modes.map(mode => (
          <SelectItem key={mode} value={mode}>
            {modeLabel(provider, mode)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
