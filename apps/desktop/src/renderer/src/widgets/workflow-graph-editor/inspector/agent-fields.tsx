import { useState, type ReactNode } from 'react';
import {
  AGENT_OUTPUT_TYPES,
  providerModelEffortOptions,
  providerSchema,
  providerSessionModes,
  sessionModeSchema,
  type AgentOutputType,
} from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import type { StepDraft } from '@/entities/workflow-graph';
import {
  providerEffortOptions,
  providerModels,
} from '@/features/new-thread/provider-options';
import { Disclosure } from '@/shared/ui/disclosure';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import { ChildChoice } from './child-fields';
import type { FieldNote } from './field-notes';

const modeLabels = {
  'read-only': 'Read-only',
  supervised: 'Workspace edits',
  'accept-edits': 'Accept edits',
  auto: 'Auto',
  'full-access': 'Full access',
};
const NONE = 'none';
const NEWLINE = String.fromCharCode(10);
const CAPABILITIES = ['browser', 'session_control', 'hooks'] as const;
type Capability = (typeof CAPABILITIES)[number];

type Props = {
  step: StepDraft;
  statuses?: ProviderStates | undefined;
  fieldId: (field: string) => string;
  notesOf: (field: string) => FieldNote[];
  update: (patch: Partial<StepDraft>) => void;
};

const lines = (text: string) =>
  text
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);

const outputsText = (outputs: StepDraft['outputs']) =>
  Object.entries(outputs ?? {})
    .map(([name, type]) => `${name}: ${type}`)
    .join('\n');

const readOutputs = (text: string): StepDraft['outputs'] => {
  const entries = lines(text).map(line => {
    const [name = '', type = 'string'] = line
      .split(':')
      .map(part => part.trim());
    return [
      name,
      (AGENT_OUTPUT_TYPES as readonly string[]).includes(type)
        ? (type as AgentOutputType)
        : 'string',
    ] as const;
  });
  return entries.length ? Object.fromEntries(entries) : undefined;
};

const counted = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

function Group({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <Disclosure
      title={title}
      triggerLabel={title}
      meta={summary}
      contentClassName="space-y-3 px-2 pt-2"
    >
      {children}
    </Disclosure>
  );
}

export function AgentFields({
  step,
  statuses,
  fieldId,
  notesOf,
  update,
}: Props) {
  const [outputs, setOutputs] = useState(() => outputsText(step.outputs));
  const [commands, setCommands] = useState(() =>
    (step.commands ?? []).join('\n'),
  );
  const [modelTemplate, setModelTemplate] = useState(false);
  const [criteriaText, setCriteriaText] = useState(() =>
    Array.isArray(step.criteria)
      ? step.criteria.join(NEWLINE)
      : (step.criteria ?? ''),
  );
  const own = step.runs_in === 'new';
  const provider = providerSchema.safeParse(step.provider).data;
  const mode = sessionModeSchema.safeParse(step.mode).data;
  const modes = provider
    ? providerSessionModes[provider]
    : [...new Set(Object.values(providerSessionModes).flat())];
  const working = own && !!step.mode;
  const readOnlyTurn = !step.mode || step.mode === 'read-only';
  const status = provider ? statuses?.[provider].status : undefined;
  const catalog = status?.status === 'ready' ? status : null;
  const modelIsTemplate = modelTemplate || !!step.model?.includes('{{');
  const efforts = providerEffortOptions(
    catalog,
    modelIsTemplate ? '' : (step.model ?? ''),
    catalog && step.model && !modelIsTemplate
      ? (providerModelEffortOptions(catalog, step.model) ?? [])
      : [],
  );
  const text = (field: keyof StepDraft, value: string) =>
    update({ [field]: value.trim() ? value : undefined });
  const capabilities = CAPABILITIES.filter(name =>
    name === 'hooks' ? step.hooks !== false : step[name],
  );
  const criteria = Array.isArray(step.criteria)
    ? step.criteria
    : step.criteria
      ? lines(step.criteria)
      : [];
  const setVerifier = (patch: NonNullable<StepDraft['verifier']>) => {
    const next = { ...step.verifier, ...patch };
    update({ verifier: Object.values(next).some(Boolean) ? next : undefined });
  };
  return (
    <div className="space-y-3">
      <Field
        id={fieldId('runs_in')}
        label="Runs in"
        hint={
          own
            ? 'A fresh session for this step.'
            : 'A turn in the session that runs the workflow.'
        }
        messages={notesOf('runs_in')}
        as="span"
      >
        <SegmentedControl
          label="Runs in"
          size="sm"
          fullWidth
          value={own ? 'new' : 'author'}
          options={[
            { value: 'author', label: 'Workflow session' },
            { value: 'new', label: 'Own session' },
          ]}
          onChange={value =>
            update({ runs_in: value === 'new' ? 'new' : undefined })
          }
        />
      </Field>
      <Field
        id={fieldId('mode')}
        label="Permission mode"
        hint={
          step.mode ? undefined : 'A read-only turn that returns a verdict.'
        }
        messages={notesOf('mode')}
      >
        <Select
          value={mode ?? (step.mode ? 'template' : NONE)}
          onValueChange={value =>
            update({
              mode:
                value === NONE
                  ? undefined
                  : value === 'template'
                    ? '{{ steps.plan.outputs.mode }}'
                    : value,
            })
          }
        >
          <SelectTrigger size="sm" id={fieldId('mode')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value={NONE}>Read-only check</SelectItem>
            {modes.map(option => (
              <SelectItem key={option} value={option}>
                {modeLabels[option]}
              </SelectItem>
            ))}
            {own && <SelectItem value="template">Template</SelectItem>}
          </SelectContent>
        </Select>
      </Field>
      {step.mode && !mode && (
        <Field id={fieldId('mode-template')} label="Permission mode template">
          <Input
            id={fieldId('mode-template')}
            size="sm"
            value={step.mode}
            onChange={event => text('mode', event.target.value)}
          />
        </Field>
      )}
      {own && (
        <>
          <Field
            id={fieldId('provider')}
            label="Provider"
            messages={notesOf('provider')}
          >
            <Select
              value={provider ?? NONE}
              onValueChange={value =>
                update({
                  provider: value === NONE ? undefined : value,
                  model: undefined,
                  effort: undefined,
                })
              }
            >
              <SelectTrigger size="sm" id={fieldId('provider')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={NONE}>Same as the workflow</SelectItem>
                {providerSchema.options.map(option => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {provider && (
            <>
              <ChildChoice
                id={fieldId('model')}
                label="Model"
                value={step.model ?? ''}
                template={modelIsTemplate}
                templateExample="{{ steps.plan.outputs.model }}"
                options={providerModels(catalog)}
                emptyLabel="Provider default"
                onChoose={(model, template) => {
                  setModelTemplate(template);
                  update({ model: model || undefined, effort: undefined });
                }}
                onEdit={model => text('model', model)}
              />
              <ChildChoice
                id={fieldId('effort')}
                label="Effort"
                value={step.effort ?? ''}
                template={!!step.effort?.includes('{{')}
                templateExample="{{ steps.plan.outputs.effort }}"
                options={efforts}
                emptyLabel="Provider default"
                canClear
                onChoose={effort => update({ effort: effort || undefined })}
                onEdit={effort => text('effort', effort)}
              />
            </>
          )}
        </>
      )}
      {readOnlyTurn && (
        <Group
          title="Commands"
          summary={
            step.commands?.length
              ? counted(step.commands.length, 'prefix', 'prefixes')
              : 'None'
          }
        >
          <Field
            id={fieldId('commands')}
            label="Approved prefixes"
            hint="One per line, such as gh pr view. The read-only turn may run commands that start with one of them."
            messages={notesOf('commands')}
          >
            <Textarea
              id={fieldId('commands')}
              rows={3}
              value={commands}
              placeholder="gh pr view"
              onChange={event => {
                setCommands(event.target.value);
                const prefixes = lines(event.target.value);
                update({ commands: prefixes.length ? prefixes : undefined });
              }}
            />
          </Field>
        </Group>
      )}
      {working && (
        <>
          <Group
            title="Workspace"
            summary={
              [
                step.repository,
                step.directory,
                step.worktree ? 'Worktree' : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Run folder'
            }
          >
            <Field
              id={fieldId('directory')}
              label="Folder"
              hint="Defaults to the run folder."
              messages={notesOf('directory')}
            >
              <Input
                id={fieldId('directory')}
                size="sm"
                value={step.directory ?? ''}
                onChange={event => text('directory', event.target.value)}
              />
            </Field>
            <Field
              id={fieldId('repository')}
              label="Tracked repository"
              messages={notesOf('repository')}
            >
              <Input
                id={fieldId('repository')}
                size="sm"
                value={step.repository ?? ''}
                placeholder="owner/name"
                onChange={event => text('repository', event.target.value)}
              />
            </Field>
            <Field id={fieldId('worktree')} label="Checkout" as="span">
              <SegmentedControl
                label="Checkout"
                size="sm"
                fullWidth
                value={step.worktree ? 'worktree' : 'folder'}
                options={[
                  { value: 'folder', label: 'In the folder' },
                  { value: 'worktree', label: 'New worktree' },
                ]}
                onChange={value =>
                  update({ worktree: value === 'worktree' || undefined })
                }
              />
            </Field>
          </Group>
          <Group
            title="Capabilities"
            summary={
              [
                step.browser ? 'Browser' : null,
                step.session_control ? 'Session control' : null,
                step.mcp
                  ? step.mcp.length
                    ? counted(step.mcp.length, 'MCP server', 'MCP servers')
                    : 'No MCP servers'
                  : null,
                step.hooks === false ? 'Hooks off' : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Defaults'
            }
          >
            <Field
              id={fieldId('capabilities')}
              label="Allow"
              hint="Browser needs a step and workflow from your own workflows folder. Session control lets the agent start workers, sessions and workflows within this computer’s limits."
              messages={[
                ...notesOf('browser'),
                ...notesOf('session_control'),
                ...notesOf('hooks'),
              ]}
              as="span"
            >
              <SegmentedControl<Capability>
                mode="multiple"
                label="Allow"
                size="sm"
                fullWidth
                value={capabilities}
                options={[
                  { value: 'browser', label: 'Browser' },
                  { value: 'session_control', label: 'Session control' },
                  { value: 'hooks', label: 'Hooks' },
                ]}
                onChange={selected =>
                  update({
                    browser: selected.includes('browser') || undefined,
                    session_control:
                      selected.includes('session_control') || undefined,
                    hooks: selected.includes('hooks') ? undefined : false,
                  })
                }
              />
            </Field>
            <Field
              id={fieldId('mcp')}
              label="MCP servers"
              hint="Empty means every server on this computer. Names separated by commas narrow the step; none turns them off."
              messages={notesOf('mcp')}
            >
              <Input
                id={fieldId('mcp')}
                size="sm"
                value={step.mcp ? step.mcp.join(', ') || 'none' : ''}
                placeholder="All servers"
                onChange={event => {
                  const value = event.target.value.trim();
                  update({
                    mcp: !value
                      ? undefined
                      : value === 'none'
                        ? []
                        : value
                            .split(',')
                            .map(name => name.trim())
                            .filter(Boolean),
                  });
                }}
              />
            </Field>
          </Group>
          <Group
            title="Acceptance"
            summary={
              criteria.length
                ? [
                    counted(criteria.length, 'criterion', 'criteria'),
                    step.attempts && step.attempts > 1
                      ? counted(step.attempts, 'attempt', 'attempts')
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : 'No verifier'
            }
          >
            <Field
              id={fieldId('criteria')}
              label="Criteria"
              hint="One per line. A verifier checks the result against them."
              messages={notesOf('criteria')}
            >
              <Textarea
                id={fieldId('criteria')}
                rows={3}
                value={criteriaText}
                onChange={event => {
                  setCriteriaText(event.target.value);
                  const items = lines(event.target.value);
                  update({
                    criteria: items.length ? items : undefined,
                    ...(items.length ? {} : { verifier: undefined }),
                  });
                }}
              />
            </Field>
            {criteria.length > 0 && (
              <>
                <Field
                  id={fieldId('verifier')}
                  label="Verifier"
                  messages={notesOf('verifier')}
                >
                  <Select
                    value={step.verifier?.provider ?? NONE}
                    onValueChange={value =>
                      setVerifier({
                        provider:
                          value === NONE
                            ? undefined
                            : providerSchema.parse(value),
                      })
                    }
                  >
                    <SelectTrigger size="sm" id={fieldId('verifier')}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value={NONE}>Same as the workflow</SelectItem>
                      {providerSchema.options.map(option => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field
                  id={fieldId('attempts')}
                  label="Attempts"
                  hint="Findings return to the same session until the result is accepted."
                  messages={notesOf('attempts')}
                >
                  <Input
                    id={fieldId('attempts')}
                    size="sm"
                    type="number"
                    min={1}
                    max={10}
                    placeholder="1"
                    value={step.attempts ?? ''}
                    onChange={event =>
                      update({
                        attempts: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      })
                    }
                  />
                </Field>
              </>
            )}
          </Group>
          <Group
            title="Outputs"
            summary={
              step.outputs ? Object.keys(step.outputs).join(', ') : 'None'
            }
          >
            <Field
              id={fieldId('outputs')}
              label="Named outputs"
              hint={`One per line as name: type. Types: ${AGENT_OUTPUT_TYPES.join(', ')}.`}
              messages={notesOf('outputs')}
            >
              <Textarea
                id={fieldId('outputs')}
                rows={2}
                value={outputs}
                placeholder="files: string-list"
                onChange={event => {
                  setOutputs(event.target.value);
                  update({ outputs: readOutputs(event.target.value) });
                }}
              />
            </Field>
          </Group>
        </>
      )}
    </div>
  );
}
