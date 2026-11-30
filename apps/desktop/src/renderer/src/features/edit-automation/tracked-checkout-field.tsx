import type { TrackedRepository } from '@nesvo/contracts';
import { Field } from '@/shared/ui/field';
import { SelectField } from '@/shared/ui/select-field';

type TrackedCheckoutFieldProps = {
  repositories: TrackedRepository[];
  directory: string;
  disabled: boolean;
  onChange: (directory: string) => void;
};

export function TrackedCheckoutField({
  repositories,
  directory,
  disabled,
  onChange,
}: TrackedCheckoutFieldProps) {
  const checkouts = repositories.filter(
    (item): item is TrackedRepository & { directory: string } =>
      !!item.directory,
  );
  if (checkouts.length === 0) return null;
  const selected = checkouts.find(item => item.directory === directory.trim());
  return (
    <Field
      id="automation-tracked-repository"
      label="Tracked repository"
      hint="Fills in the folder with the repository’s local checkout."
    >
      <SelectField
        value={selected?.id ?? ''}
        disabled={disabled}
        onValueChange={id => {
          const choice = checkouts.find(item => item.id === id);
          if (choice) onChange(choice.directory);
        }}
        id="automation-tracked-repository"
        size="md"
        placeholder="Choose a tracked repository"
        options={checkouts.map(item => ({
          value: item.id,
          label: item.repository,
        }))}
      />
    </Field>
  );
}
