import { ListGroup } from '@/shared/ui/list-group';
import { Label } from '@/shared/ui/label';
import { useId, useState } from 'react';
import {
  validateHumanAnswer,
  type PinnedHumanDecision,
  type HumanDecisionAnswer,
} from '@nesvo/contracts';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { SelectField } from '@/shared/ui/select-field';

export function TypedGateInput({
  decision,
  narrowedPaths,
  enabled,
  onSubmit,
}: {
  decision: PinnedHumanDecision;
  narrowedPaths?: string[] | undefined;
  enabled: boolean;
  onSubmit: (answer: HumanDecisionAnswer) => void;
}) {
  const id = useId();
  const [choice, setChoice] = useState('');
  const [paths, setPaths] = useState<string[]>([]);
  const [allFiles, setAllFiles] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const { form } = decision;
  if (form.kind === 'binary') return null;
  const answer: HumanDecisionAnswer =
    form.kind === 'choice'
      ? { kind: 'choice', option: choice }
      : form.kind === 'files'
        ? { kind: 'files', paths }
        : {
            kind: 'fields',
            values: Object.fromEntries(
              form.fields.flatMap(field => {
                const value = fields[field.id];
                if (!value?.trim()) return [];
                const parsed =
                  field.type === 'boolean'
                    ? value === 'yes'
                    : field.type === 'number'
                      ? Number(value)
                      : value.trim();
                return [[field.id, parsed]];
              }),
            ),
          };
  const valid =
    validateHumanAnswer(decision, answer) &&
    (answer.kind !== 'files' || paths.length > 0);
  return (
    <form
      aria-label="Gate decision"
      className="col-span-full min-w-0 max-w-2xl space-y-2"
      onSubmit={event => {
        event.preventDefault();
        if (valid && enabled) onSubmit(answer);
      }}
    >
      {form.kind === 'choice' && (
        <Field id={id} label="Choose an option">
          <SelectField
            value={choice}
            onValueChange={setChoice}
            disabled={!enabled}
            id={id}
            placeholder="Choose an option"
            options={form.options.map(option => ({
              value: option.id,
              label: option.label,
            }))}
          />
        </Field>
      )}
      {form.kind === 'files' && narrowedPaths?.length ? (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => setAllFiles(value => !value)}
        >
          {allFiles ? 'Show suggested paths' : 'Show all changed files'}
        </Button>
      ) : null}
      {form.kind === 'files' && (
        <ListGroup
          as="div"
          role="group"
          aria-label="Changed files"
          className="max-h-56 overflow-y-auto"
        >
          {(narrowedPaths?.length && !allFiles
            ? narrowedPaths
            : decision.files
          )?.map((path, index) => (
            <Label
              key={path}
              htmlFor={`${id}-file-${index}`}
              className="min-w-0 py-1.5 text-ui leading-5 font-normal"
            >
              <Checkbox
                id={`${id}-file-${index}`}
                checked={paths.includes(path)}
                disabled={!enabled}
                onCheckedChange={checked =>
                  setPaths(current =>
                    checked
                      ? [...current, path]
                      : current.filter(item => item !== path),
                  )
                }
              />
              <span className="min-w-0 break-all">{path}</span>
            </Label>
          ))}
        </ListGroup>
      )}
      {form.kind === 'fields' &&
        form.fields.map(field => {
          const fieldId = `${id}-${field.id}`;
          const value = fields[field.id] ?? '';
          const change = (next: string) =>
            setFields(current => ({ ...current, [field.id]: next }));
          return (
            <Field
              id={fieldId}
              key={field.id}
              label={field.label}
              hint={field.required ? null : 'Optional'}
            >
              {field.type === 'boolean' ? (
                <SelectField
                  value={value}
                  onValueChange={change}
                  disabled={!enabled}
                  id={fieldId}
                  placeholder="Choose yes or no"
                  options={[
                    { value: 'yes', label: 'Yes' },
                    { value: 'no', label: 'No' },
                    ...(!field.required
                      ? [{ value: ' ', label: 'Clear' }]
                      : []),
                  ]}
                />
              ) : (
                <Input
                  id={fieldId}
                  type={field.type === 'number' ? 'number' : 'text'}
                  step="any"
                  value={value}
                  disabled={!enabled}
                  maxLength={
                    field.type === 'text' ? field.max_length : undefined
                  }
                  onChange={event => change(event.target.value)}
                />
              )}
            </Field>
          );
        })}
      <Button type="submit" variant="secondary" disabled={!valid || !enabled}>
        {form.kind === 'files' ? 'Approve selected files' : 'Confirm decision'}
      </Button>
    </form>
  );
}
