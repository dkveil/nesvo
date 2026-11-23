import { useState } from 'react';
import {
  isProviderSessionMode,
  providerModelEffortOptions,
  providerModelMatches,
  type Provider,
  providerSchema,
  providerSessionModes,
  sessionModeSchema,
  type WorkflowChildPolicy,
  type WorkflowChildSession,
  type WorkflowItemSource,
} from '@nesvo/contracts';
import { type ProviderStates } from '@/entities/session';
import type { StepDraft } from '@/entities/workflow-graph';
import {
  providerEffortOptions,
  providerModels,
  selectedOption,
  type ProviderOption,
} from '@/features/new-thread/provider-options';
import { Badge } from '@/shared/ui/badge';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusMessage } from '@/shared/ui/status-message';
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';
import { Hint } from '@/shared/ui/tooltip';
import type { FieldNote } from './field-notes';
import { readInlineItems } from './step-form';

const modeLabels = {
  'read-only': 'Read-only',
  supervised: 'Workspace edits',
  'accept-edits': 'Accept edits',
  auto: 'Auto',
};

const sources = {
  inline: { label: 'Inline list', source: { kind: 'inline', values: [] } },
  file: { label: 'File', source: { kind: 'file', path: '' } },
  output: { label: 'Step output', source: { kind: 'output', reference: '' } },
} satisfies Record<
  WorkflowItemSource['kind'],
  { label: string; source: WorkflowItemSource }
>;

const failures = {
  continue: 'Continue',
  'stop-remaining': 'Stop remaining',
  'fail-run': 'Fail run',
} satisfies Record<WorkflowChildPolicy['on_fail'], string>;

type Props = {
  step: StepDraft;
  statuses?: ProviderStates;
  fieldId: (field: string) => string;
  notesOf: (field: string) => FieldNote[];
  update: (patch: Partial<StepDraft>) => void;
};

const templated = (value: string | undefined) => value?.includes('{{') ?? false;

export function ChildFields({
  step,
  statuses,
  fieldId,
  notesOf,
  update,
}: Props) {
  const { session, policy, items } = step;
  const [modelTemplate, setModelTemplate] = useState(false);
  const [effortTemplate, setEffortTemplate] = useState(false);
  const [providerTemplate, setProviderTemplate] = useState(false);
  const [modeTemplate, setModeTemplate] = useState(false);
  const [reset, setReset] = useState('');
  if (!session) return null;
  const provider = providerSchema.safeParse(session.provider).data ?? null;
  const providerIsTemplate = providerTemplate || templated(session.provider);
  const modeIsTemplate = modeTemplate || templated(session.mode);
  const modes = provider
    ? providerSessionModes[provider]
    : ([...new Set(Object.values(providerSessionModes).flat())] as const);
  const modelIsTemplate = modelTemplate || templated(session.model);
  const effortIsTemplate = effortTemplate || templated(session.effort);
  const readyCatalog = (provider: Provider) => {
    const { status, error } = statuses?.[provider] ?? {};
    return !error && status?.status === 'ready' && status.modelsCheckedAt
      ? status
      : null;
  };
  const effortOptions = (
    provider: Provider,
    model: string,
    template: boolean,
  ) => {
    const catalog = readyCatalog(provider);
    if (!catalog) return null;
    if (!template) return providerModelEffortOptions(catalog, model);
    const options = catalog.models.flatMap(
      entry => providerModelEffortOptions(catalog, entry.id) ?? [],
    );
    return [...new Map(options.map(option => [option.id, option])).values()];
  };
  const catalog = provider ? readyCatalog(provider) : null;
  const options = provider
    ? effortOptions(provider, session.model, modelIsTemplate)
    : null;
  const effortChoices = providerEffortOptions(
    catalog,
    modelIsTemplate ? '' : session.model,
    options ?? [],
  );
  const modelHint = catalog
    ? undefined
    : !provider
      ? 'The provider is resolved at runtime, so the host checks the model when the step starts.'
      : statuses?.[provider].loading
        ? 'Checking models on this computer…'
        : 'Model catalog is unavailable on this computer.';
  const setSession = (patch: Partial<WorkflowChildSession>) =>
    update({ session: { ...session, ...patch } });
  const changeSelection = (
    provider: Provider,
    model: string,
    template: boolean,
    modelReset = false,
  ) => {
    const supported = effortOptions(provider, model, template);
    const effortReset =
      !effortIsTemplate &&
      !!session.effort &&
      supported !== null &&
      !supported.some(option => option.id === session.effort);
    setReset(
      modelReset && effortReset
        ? 'Model and effort reset to the provider defaults.'
        : modelReset
          ? 'Model reset to the provider default.'
          : effortReset
            ? 'Effort reset to the provider default.'
            : '',
    );
    const mode = sessionModeSchema.safeParse(session.mode).data;
    setSession({
      provider,
      model,
      effort: effortReset ? undefined : session.effort,
      mode:
        !mode || isProviderSessionMode(provider, mode)
          ? session.mode
          : 'read-only',
    });
  };
  const setPolicy = (patch: Partial<WorkflowChildPolicy>) => {
    if (policy) update({ policy: { ...policy, ...patch } });
  };
  return (
    <div className="space-y-3">
      <Field
        id={fieldId('child-workflow')}
        label="Child workflow"
        hint="Leave empty to run the prompt in a child session without a workflow."
        messages={notesOf('session')}
      >
        <Input
          id={fieldId('child-workflow')}
          size="sm"
          value={session.workflow ?? ''}
          placeholder="worker-gates"
          onChange={event =>
            setSession({ workflow: event.target.value || undefined })
          }
        />
      </Field>
      <Field
        id={fieldId('child-title')}
        label="Session title"
        hint="Use a template such as {{ item.id }}."
      >
        <Input
          id={fieldId('child-title')}
          size="sm"
          value={session.title}
          onChange={event => setSession({ title: event.target.value })}
        />
      </Field>
      <ChildChoice
        id={fieldId('child-provider')}
        label="Provider"
        value={session.provider}
        template={providerIsTemplate}
        templateExample="{{ item.provider }}"
        options={providerSchema.options.map(id => ({ id, label: id }))}
        onChoose={(value, template) => {
          setProviderTemplate(template);
          if (template) return setSession({ provider: value });
          const next = providerSchema.parse(value);
          const nextCatalog = readyCatalog(next);
          const modelReset =
            !modelIsTemplate &&
            session.model !== 'default' &&
            !!nextCatalog &&
            !nextCatalog.models.some(entry =>
              providerModelMatches(entry, session.model),
            );
          changeSelection(
            next,
            modelReset ? 'default' : session.model,
            modelIsTemplate,
            modelReset,
          );
        }}
        onEdit={value => setSession({ provider: value })}
      />
      <ChildChoice
        id={fieldId('child-mode')}
        label="Permission mode"
        value={session.mode}
        template={modeIsTemplate}
        templateExample="{{ item.mode }}"
        options={modes.map(id => ({ id, label: modeLabels[id] }))}
        onChoose={(mode, template) => {
          setModeTemplate(template);
          setSession({ mode });
        }}
        onEdit={mode => setSession({ mode })}
      />
      <ChildChoice
        id={fieldId('child-model')}
        label="Model"
        hint={modelHint}
        value={session.model}
        template={modelIsTemplate}
        templateExample="{{ item.model }}"
        options={providerModels(catalog)}
        onChoose={(model, template) => {
          setModelTemplate(template);
          if (provider) changeSelection(provider, model, template);
          else setSession({ model });
        }}
        onEdit={model => setSession({ model })}
      />
      <ChildChoice
        id={fieldId('child-effort')}
        label="Effort"
        value={session.effort ?? ''}
        template={effortIsTemplate}
        templateExample="{{ item.effort }}"
        options={effortChoices}
        emptyLabel={modelIsTemplate ? 'Resolved at runtime' : 'Unavailable'}
        canClear={!effortChoices.some(option => option.id === '')}
        onChoose={(effort, template) => {
          setEffortTemplate(template);
          setReset('');
          setSession({ effort: effort || undefined });
        }}
        onEdit={effort => setSession({ effort: effort || undefined })}
      />
      {reset && <StatusMessage tone="info">{reset}</StatusMessage>}
      <Field
        id={fieldId('child-directory')}
        label="Folder"
        hint="Defaults to the parent run folder."
      >
        <Input
          id={fieldId('child-directory')}
          size="sm"
          value={session.directory ?? ''}
          onChange={event =>
            setSession({ directory: event.target.value || undefined })
          }
        />
      </Field>
      <Field
        id={fieldId('child-worktree')}
        label="Create a worktree"
        layout="switch"
      >
        <Switch
          id={fieldId('child-worktree')}
          checked={session.worktree ?? false}
          onCheckedChange={worktree => setSession({ worktree })}
        />
      </Field>
      <Field
        id={fieldId('child-browser')}
        label="Use the browser"
        hint="Needs a step and workflow from your own workflows folder and browser support on this computer."
        layout="switch"
      >
        <Switch
          id={fieldId('child-browser')}
          checked={session.browser ?? false}
          onCheckedChange={browser =>
            setSession({ browser: browser || undefined })
          }
        />
      </Field>
      <Field
        id={fieldId('child-session-control')}
        label="Session control"
        hint="Lets the child start workers, sessions and workflows within this computer's Session control limits."
        layout="switch"
      >
        <Switch
          id={fieldId('child-session-control')}
          checked={session.session_control ?? false}
          onCheckedChange={enabled =>
            setSession({ session_control: enabled || undefined })
          }
        />
      </Field>
      <Field
        id={fieldId('max_depth')}
        label="Maximum nesting depth"
        messages={notesOf('max_depth')}
      >
        <Input
          id={fieldId('max_depth')}
          size="sm"
          type="number"
          min={1}
          max={8}
          placeholder="2"
          value={step.max_depth ?? ''}
          onChange={event =>
            update({
              max_depth: event.target.value
                ? Number(event.target.value)
                : undefined,
            })
          }
        />
      </Field>
      {items && policy && (
        <>
          <Field id={fieldId('items-kind')} label="Items from">
            <Select
              value={items.kind}
              onValueChange={value =>
                update({
                  items: sources[value as WorkflowItemSource['kind']].source,
                  itemsText: undefined,
                })
              }
            >
              <SelectTrigger size="sm" id={fieldId('items-kind')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {Object.entries(sources).map(([value, source]) => (
                  <SelectItem key={value} value={value}>
                    {source.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field
            id={fieldId('items')}
            label={
              items.kind === 'inline'
                ? 'JSON items'
                : items.kind === 'file'
                  ? 'File path'
                  : 'Output reference'
            }
            messages={notesOf('items')}
          >
            {items.kind === 'inline' ? (
              <Textarea
                id={fieldId('items')}
                value={step.itemsText ?? JSON.stringify(items.values, null, 2)}
                onChange={event => {
                  const text = event.target.value;
                  const values = readInlineItems(text);
                  update({
                    itemsText: text,
                    ...(values ? { items: { kind: 'inline', values } } : {}),
                  });
                }}
              />
            ) : items.kind === 'file' ? (
              <Input
                id={fieldId('items')}
                size="sm"
                value={items.path}
                placeholder="stages.md"
                onChange={event =>
                  update({ items: { kind: 'file', path: event.target.value } })
                }
              />
            ) : (
              <Input
                id={fieldId('items')}
                size="sm"
                value={items.reference}
                placeholder="steps.prepare.outputs.items"
                onChange={event =>
                  update({
                    items: { kind: 'output', reference: event.target.value },
                  })
                }
              />
            )}
          </Field>
          {(
            [
              ['max_parallel', 'Hard parallel limit', 1, 32],
              ['soft_limit', 'Soft parallel limit', 1, 32],
              ['min_free_ram_mb', 'Minimum free RAM (MiB)', 0, 1_048_576],
              [
                'min_plan_remaining_percent',
                'Minimum provider plan remaining (%)',
                0,
                100,
              ],
              ['max_cpu_load_percent', 'Maximum CPU load (%)', 1, 100],
            ] as const
          ).map(([key, label, min, max]) => (
            <Field
              key={key}
              id={fieldId(key)}
              label={label}
              messages={key === 'max_parallel' ? notesOf('policy') : undefined}
            >
              <Input
                id={fieldId(key)}
                size="sm"
                type="number"
                min={min}
                max={max}
                value={policy[key] ?? ''}
                onChange={event => {
                  const value = event.target.value;
                  if (key === 'soft_limit' || key === 'max_cpu_load_percent')
                    setPolicy({ [key]: value ? Number(value) : undefined });
                  else setPolicy({ [key]: value ? Number(value) : 0 });
                }}
              />
            </Field>
          ))}
          <Field id={fieldId('item-on-fail')} label="On child failure">
            <Select
              value={policy.on_fail}
              onValueChange={on_fail =>
                setPolicy({
                  on_fail: on_fail as WorkflowChildPolicy['on_fail'],
                })
              }
            >
              <SelectTrigger size="sm" id={fieldId('item-on-fail')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {Object.entries(failures).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </>
      )}
    </div>
  );
}

function ChildChoice({
  id,
  label,
  hint,
  value,
  template,
  templateExample,
  options,
  emptyLabel,
  canClear = false,
  onChoose,
  onEdit,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  template: boolean;
  templateExample: string;
  options: ProviderOption[];
  emptyLabel?: string;
  canClear?: boolean;
  onChoose: (value: string, template: boolean) => void;
  onEdit: (value: string) => void;
}) {
  const selected = selectedOption(options, value);
  const selection = selected?.resolvedId ? value : (selected?.id ?? value);
  const saved = !!value && !template && !selected;
  const description =
    hint ??
    (saved ? 'The saved value is unavailable for this selection.' : undefined);
  return (
    <>
      <Field id={id} label={label} hint={description}>
        <Select
          value={
            template
              ? 'template'
              : selected || value
                ? 'value:' + selection
                : ''
          }
          onValueChange={choice =>
            onChoose(
              choice === 'template'
                ? templateExample
                : choice === 'clear'
                  ? ''
                  : choice.slice('value:'.length),
              choice === 'template',
            )
          }
        >
          <SelectTrigger
            id={id}
            size="sm"
            className="max-w-full"
            aria-describedby={description ? id + '-hint' : undefined}
          >
            <SelectValue placeholder={emptyLabel}>
              {!template && selected?.resolvedId && selected.id !== value
                ? selected.label
                : undefined}
            </SelectValue>
          </SelectTrigger>
          <SelectContent position="popper">
            {options.map(option => (
              <SelectItem key={option.id} value={'value:' + option.id}>
                {option.label}
                {option.resolvedId && (
                  <Hint
                    label={
                      option.assumed ? (
                        <span>
                          Default effort{' '}
                          <span className="text-muted-foreground">
                            (assumed)
                          </span>
                        </span>
                      ) : undefined
                    }
                  >
                    <Badge size="xs">Default</Badge>
                  </Hint>
                )}
              </SelectItem>
            ))}
            {saved && (
              <SelectItem value={'value:' + value} disabled>
                {value} (saved)
              </SelectItem>
            )}
            {canClear && (template || value) && (
              <SelectItem value="clear">Clear effort</SelectItem>
            )}
            <SelectItem value="template">Template</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      {template && (
        <Field id={id + '-template'} label={label + ' template'}>
          <Input
            id={id + '-template'}
            value={value}
            placeholder={templateExample}
            onChange={event => onEdit(event.target.value)}
          />
        </Field>
      )}
    </>
  );
}
