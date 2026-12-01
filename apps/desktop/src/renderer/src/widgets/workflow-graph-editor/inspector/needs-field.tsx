import { Fieldset } from '@/shared/ui/fieldset';
import { List, ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';
import { Badge } from '@/shared/ui/badge';
import { useState } from 'react';
import { workflowDefinitionLimits, stepNeedSchema } from '@nesvo/contracts';
import { X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { IconButton } from '@/shared/ui/icon-button';
import { Input } from '@/shared/ui/input';
import { Switch } from '@/shared/ui/switch';
import { describedBy, notesId, type FieldNote } from './field-notes';
import { Field, FieldMessages } from '@/shared/ui/field';

type Props = {
  id: string;

  needs: string[];
  notes: FieldNote[];
  onChange: (needs: string[]) => void;
};

const BROWSER_NEED = 'browser';
const ENV_PREFIX = 'env:';
const ENV_NAME_LENGTH = 60;

const draftNotes = (need: string, needs: string[]): FieldNote[] => {
  if (!need.slice(ENV_PREFIX.length)) return [];
  const parsed = stepNeedSchema.safeParse(need);
  if (!parsed.success)
    return parsed.error.issues.map(issue => ({
      severity: 'error',
      message: issue.message,
    }));
  if (needs.includes(need))
    return [{ severity: 'error', message: 'List each need once.' }];
  if (needs.length >= workflowDefinitionLimits.needs)
    return [
      {
        severity: 'error',
        message: `A step lists at most ${workflowDefinitionLimits.needs} needs.`,
      },
    ];
  return [];
};

export function NeedsField({
  id,

  needs,
  notes,
  onChange,
}: Props) {
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const inputId = `${id}-env`;
  const need = `${ENV_PREFIX}${name.trim()}`;
  const pending = draftNotes(need, needs);
  const variables = needs.filter(item => item.startsWith(ENV_PREFIX));
  const browser = needs.includes(BROWSER_NEED);
  const canAdd = !!name.trim() && pending.length === 0;
  const add = () => {
    if (!canAdd) {
      setTouched(true);
      return;
    }
    onChange([...needs, need]);
    setName('');
    setTouched(false);
  };
  return (
    <Fieldset legend="Needs" aria-describedby={describedBy(id, notes)}>
      <Field id={`${id}-browser`} label="Browser" layout="inline">
        <div className="flex min-h-7 items-center">
          <Switch
            id={`${id}-browser`}
            checked={browser}
            disabled={
              !browser && needs.length >= workflowDefinitionLimits.needs
            }
            onCheckedChange={checked =>
              onChange(
                checked
                  ? [...needs, BROWSER_NEED]
                  : needs.filter(item => item !== BROWSER_NEED),
              )
            }
          />
        </div>
      </Field>
      <Field id={id + '-signing'} label="Git signing" layout="inline">
        <Switch
          id={id + '-signing'}
          checked={needs.includes('git-signing')}
          disabled={
            !needs.includes('git-signing') &&
            needs.length >= workflowDefinitionLimits.needs
          }
          onCheckedChange={checked =>
            onChange(
              checked
                ? [...needs, 'git-signing']
                : needs.filter(item => item !== 'git-signing'),
            )
          }
        />
      </Field>
      {variables.length > 0 && (
        <List
          aria-label="Environment variables"
          className="flex flex-wrap gap-1"
        >
          {variables.map(item => (
            <ListItem key={item} className="flex items-center gap-0.5">
              <Badge appearance="outline">
                <Text mono>{item}</Text>
              </Badge>
              <IconButton
                size={20}
                label={`Remove ${item}`}
                onClick={() =>
                  onChange(needs.filter(existing => existing !== item))
                }
              >
                <X />
              </IconButton>
            </ListItem>
          ))}
        </List>
      )}
      <Field
        id={inputId}
        label="Environment"
        layout="inline"
        messages={touched ? pending : []}
      >
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Text
              aria-hidden="true"
              mono
              size="xs"
              tone="muted"
              className="pointer-events-none absolute inset-y-0 left-2 flex items-center"
            >
              {ENV_PREFIX}
            </Text>
            <Input
              id={inputId}
              aria-label="Environment variable"
              value={name}
              placeholder="NAME"
              autoComplete="off"
              spellCheck={false}
              maxLength={ENV_NAME_LENGTH}
              aria-invalid={(touched && pending.length > 0) || undefined}
              aria-describedby={
                touched && pending.length
                  ? notesId(inputId)
                  : describedBy(id, notes)
              }
              onChange={event => setName(event.target.value)}
              onBlur={() => setTouched(true)}
              onKeyDown={event => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing)
                  return;
                event.preventDefault();
                add();
              }}
              mono
              className="pl-10"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={!canAdd}
            onClick={add}
          >
            Add
          </Button>
        </div>
      </Field>
      <FieldMessages id={notesId(id)} messages={notes} />
    </Fieldset>
  );
}
