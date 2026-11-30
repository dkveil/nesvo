import type { Provider, ProviderProfile } from '@nesvo/contracts';
import { SelectField } from '@/shared/ui/select-field';

const DEFAULT = 'default';
const INHERIT = 'inherit';

export function ProfileSelect({
  id,
  label = 'Provider account',
  profiles,
  provider,
  value,
  onChange,
  inherit,
  disabled,
  className,
  fullWidth = true,
}: {
  id?: string;
  label?: string;
  profiles: ProviderProfile[];
  provider: Provider | null;
  value: string | null | undefined;
  onChange: (id: string | null | undefined) => void;
  inherit?: string;
  disabled?: boolean;
  className?: string;
  fullWidth?: boolean;
}) {
  const available = profiles.filter(profile => profile.provider === provider);
  const missing = value && !available.some(profile => profile.id === value);
  return (
    <SelectField
      value={value ?? (value === undefined && inherit ? INHERIT : DEFAULT)}
      onValueChange={next =>
        onChange(next === INHERIT ? undefined : next === DEFAULT ? null : next)
      }
      disabled={disabled || !provider}
      id={id}
      aria-label={label}
      size="md"
      className={className}
      fullWidth={fullWidth}
      options={[
        ...(inherit ? [{ value: INHERIT, label: inherit }] : []),
        { value: DEFAULT, label: 'Default account' },
        ...available.map(profile => ({
          value: profile.id,
          label: profile.label,
        })),
        ...(missing ? [{ value: value, label: 'Account unavailable' }] : []),
      ]}
    />
  );
}
