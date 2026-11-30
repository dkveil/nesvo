import type { Computer } from '@nesvo/contracts';
import { SelectField, type SelectFieldProps } from '@/shared/ui/select-field';

type ComputerSelectProps = Omit<
  SelectFieldProps,
  'options' | 'value' | 'defaultValue' | 'onValueChange'
> & {
  computers: readonly Pick<Computer, 'id' | 'name' | 'status'>[];
  value: string;
  onChange: (id: string) => void;
  hideSingle?: boolean;
};

export function ComputerSelect({
  computers,
  value,
  onChange,
  hideSingle = false,
  fullWidth = false,
  'aria-label': ariaLabel = 'Computer',
  ...props
}: ComputerSelectProps) {
  if (hideSingle && computers.length <= 1) return null;

  return (
    <SelectField
      {...props}
      aria-label={ariaLabel}
      fullWidth={fullWidth}
      value={value}
      onValueChange={onChange}
      options={computers.map(computer => ({
        value: computer.id,
        label:
          computer.status === 'disconnected' || computer.status === 'error'
            ? computer.name + ' \u00b7 Offline'
            : computer.name,
      }))}
    />
  );
}
