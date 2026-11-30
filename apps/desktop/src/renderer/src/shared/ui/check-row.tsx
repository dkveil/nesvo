import { useId, type ComponentProps } from 'react';
import { Checkbox } from '@/shared/ui/checkbox';
import { ListRow } from '@/shared/ui/list-row';

type CheckboxProps = ComponentProps<typeof Checkbox>;
type CheckRowProps = Omit<
  ComponentProps<typeof ListRow>,
  | 'leading'
  | 'onClick'
  | 'mainProps'
  | 'labelFor'
  | 'density'
  | 'size'
  | 'tone'
  | 'disclosure'
  | 'dropIndicator'
  | 'actionsPlacement'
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
  density = 'compact',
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
      density={density}
      actionsPlacement="visible"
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
