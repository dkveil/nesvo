import type { ComponentProps } from 'react';
import { definitionScopeSchema, type DefinitionScope } from '@nesvo/contracts';
import { savedInHint, savedInLabels } from '@/shared/lib/saved-in';
import { Field } from './field';
import { SelectField, type SelectFieldProps } from './select-field';

type Props = Pick<
  ComponentProps<typeof Field>,
  'id' | 'layout' | 'className'
> & {
  scope: DefinitionScope;
  onChange?: (scope: DefinitionScope) => void;
  disabled?: boolean;
  projectDisabled?: boolean;
  projectPath?: string;
  size?: SelectFieldProps['size'];
  triggerClassName?: string;
};

export function SavedInField({
  id,
  layout,
  className,
  scope,
  onChange,
  disabled,
  projectDisabled,
  projectPath,
  size,
  triggerClassName,
}: Props) {
  const hint = savedInHint(scope, projectPath);
  const inline = layout === 'inline';
  const field = (
    <SelectField
      id={id}
      label="Saved in"
      field={{ layout, className, hint: inline ? undefined : hint }}
      aria-describedby={inline ? id + '-hint' : undefined}
      size={size}
      className={triggerClassName}
      value={scope}
      disabled={disabled || !onChange}
      onValueChange={value => onChange?.(definitionScopeSchema.parse(value))}
      options={[
        {
          value: 'project',
          label: savedInLabels.project,
          disabled: projectDisabled,
        },
        { value: 'global', label: savedInLabels.global },
      ]}
    />
  );
  return inline ? (
    <div className="space-y-1">
      {field}
      <p
        id={`${id}-hint`}
        className="text-2xs leading-4 text-subtle-foreground"
      >
        {hint}
      </p>
    </div>
  ) : (
    field
  );
}
