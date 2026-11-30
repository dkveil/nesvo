import { useId, type ComponentProps } from 'react';
import { Checkbox } from '@/shared/ui/checkbox';
import { ListRow } from '@/shared/ui/list-row';

type CheckboxProps = ComponentProps<typeof Checkbox>;
type CheckRowProps = Omit<
  ComponentProps<typeof ListRow>,
  'leading' | 'onClick' | 'mainProps' | 'labelFor' | 'density'
> & {
  density?: 'compact' | 'two-line';
  checked: NonNullable<CheckboxProps['checked']>;
  onCheckedChange: NonNullable<CheckboxProps['onCheckedChange']>;
  checkboxProps?: Omit<
    CheckboxProps,
    'id' | 'checked' | 'disabled' | 'onCheckedChange'
  >;
};

export function CheckRow({
  checked,
  onCheckedChange,
  checkboxProps,
  disabled,
  ...props
}: CheckRowProps) {
  const id = useId();
  return (
    <ListRow
      labelFor={id}
      disabled={disabled}
      leading={
        <Checkbox
          {...checkboxProps}
          id={id}
          checked={checked}
          disabled={disabled}
          onCheckedChange={onCheckedChange}
        />
      }
      {...props}
    />
  );
}
