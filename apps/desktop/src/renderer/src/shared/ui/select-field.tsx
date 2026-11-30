import { useId, type ComponentProps, type ReactNode } from 'react';
import { Field } from './field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  icon?: ReactNode;
};

type RootProps = Omit<ComponentProps<typeof Select>, 'children' | 'dir'>;
type TriggerProps = Pick<
  ComponentProps<typeof SelectTrigger>,
  | 'id'
  | 'size'
  | 'variant'
  | 'fullWidth'
  | 'className'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-describedby'
  | 'aria-invalid'
>;

export type SelectFieldProps = RootProps &
  TriggerProps & {
    options: readonly SelectOption[];
    label?: string;
    field?: Omit<ComponentProps<typeof Field>, 'children' | 'id' | 'label'>;
    placeholder?: string;
    valueLabel?: string;
    align?: ComponentProps<typeof SelectContent>['align'];
    'data-field'?: string;
  };

export function SelectField({
  options,
  label,
  field,
  id,
  size,
  variant,
  fullWidth = true,
  className,
  placeholder,
  valueLabel,
  align = 'start',
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  'data-field': dataField,
  ...props
}: SelectFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const messages = field?.messages;
  const hintIds = [
    describedBy,
    field?.hint || field?.tip ? controlId + '-hint' : undefined,
    messages?.length ? controlId + '-messages' : undefined,
  ]
    .filter(Boolean)
    .join(' ');
  const control = (
    <Select {...props}>
      <SelectTrigger
        id={controlId}
        size={size}
        variant={variant}
        fullWidth={fullWidth}
        className={className}
        aria-label={ariaLabel}
        aria-labelledby={
          labelledBy ??
          (label && field?.as === 'span' ? controlId + '-label' : undefined)
        }
        aria-describedby={hintIds || undefined}
        aria-invalid={
          invalid ??
          (messages?.some(message => message.severity === 'error') || undefined)
        }
        data-field={dataField}
      >
        <SelectValue placeholder={placeholder}>{valueLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" align={align}>
        {options.map(option => (
          <SelectItem
            key={option.value}
            value={option.value}
            textValue={option.label}
            description={option.description}
            disabled={option.disabled}
          >
            {option.icon}
            <span className="min-w-0 truncate">{option.label}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return label ? (
    <Field {...field} id={controlId} label={label}>
      {control}
    </Field>
  ) : (
    control
  );
}
