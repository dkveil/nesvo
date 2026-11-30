import { providerSchema, type Provider } from '@nesvo/contracts';
import {
  SelectField,
  type SelectFieldProps,
  type SelectOption,
} from '@/shared/ui/select-field';
import { providerLabels } from './provider-labels';

type ProviderSelectProps<Extra extends string> = Omit<
  SelectFieldProps,
  'options' | 'value' | 'defaultValue' | 'onValueChange'
> & {
  providers?: readonly Provider[];
  value: Provider | NoInfer<Extra> | '';
  onChange: (value: Provider | NoInfer<Extra>) => void;
  leadingOptions?: readonly (SelectOption & { value: Extra })[];
};

export function ProviderSelect<Extra extends string = never>({
  providers = providerSchema.options,
  value,
  onChange,
  leadingOptions = [],
  ...props
}: ProviderSelectProps<Extra>) {
  return (
    <SelectField
      {...props}
      value={value}
      onValueChange={next => {
        const provider = providers.find(item => item === next);
        const extra = leadingOptions.find(item => item.value === next);
        if (provider) onChange(provider);
        else if (extra) onChange(extra.value);
      }}
      options={[
        ...leadingOptions,
        ...providers.map(provider => ({
          value: provider,
          label: providerLabels[provider],
        })),
      ]}
    />
  );
}
