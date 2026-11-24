import { useState, type ReactNode } from 'react';
import {
  AGENT_OUTPUT_TYPES,
  agentTaskLimits,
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
import { InspectorGroup, inlineFieldClass } from './group';

const modeLabels = {
  'read-only': 'Read-only',
  supervised: 'Workspace edits',
  'accept-edits': 'Accept edits',
  auto: 'Auto',
  'full-access': 'Full access',
};
const NONE = 'none';
const FRESH = 'fresh';
const NEWLINE = String.fromCharCode(10);
const CAPABILITIES = ['browser', 'session_control', 'hooks'] as const;
type Capability = (typeof CAPABILITIES)[number];
const OWN_SESSION_NOTE = 'Needs its own session and a mode.';

type Props = {
  step: StepDraft;
  statuses?: ProviderStates | undefined;
  fieldId: (field: string) => string;
  notesOf: (field: string) => FieldNote[];
  update: (patch: Partial<StepDraft>) => void;
  skillProvider: ReactNode;
  children?: ReactNode;
};

const lines = (text: string) =>
  text
    .split(NEWLINE)
    .map(line => line.trim())
    .filter(Boolean);

const outputsText = (outputs: StepDraft['outputs']) =>
  Object.entries(outputs ?? {})
    .map(([name, type]) => `${name}: ${type}`)
    .join(NEWLINE);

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

const listText = (names: readonly string[] | undefined) =>
  names ? names.join(', ') || 'none' : '';

const readList = (text: string): string[] | undefined => {
  const value = text.trim();
  if (!value) return undefined;
  if (value === 'none') return [];
  return value
    .split(',')
    .map(name => name.trim())
    .filter(Boolean);
};

const narrowed = (
  names: readonly string[] | undefined,
  one: string,
  many: string,
) =>
  names
    ? names.length
      ? counted(names.length, one, many)
      : `No ${many}`
    : null;

export function AgentFields({
  step,
  statuses,
  fieldId,
  notesOf,
  update,
  skillProvider,
  children,
}: Props) {
  const [outputs, setOutputs] = useState(() => outputsText(step.outputs));
  const [commands, setCommands] = useState(() =>
    (step.commands ?? []).join(NEWLINE),
  );
  const [skills, setSkills] = useState(() => listText(step.skills));
  const [servers, setServers] = useState(() => listText(step.mcp));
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
  const verifier =
    step.verifier?.provider ??
    (step.verifier?.runs_in === 'new' ? FRESH : NONE);
  const noted = (...fields: string[]) =>
    fields.some(field => notesOf(field).length > 0);
  return (
    <div className="space-y-3">
      <Field
        id={fieldId('runs_in')}
        label="Runs in"
        tip="Workflow session: a turn in the session that runs the workflow. Own session: a fresh session for this step, which can run beside other steps."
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
      <ChildChoice
        id={fieldId('mode')}
        label="Mode"
        tip="The permission mode of this turn. Without one the step is a read-only check that returns a verdict."
        value={step.mode ?? ''}
        template={!!step.mode && !mode}
        templateExample="{{ steps.plan.outputs.mode }}"
        allowTemplate={own}
        fixed=""
        options={[
          { id: '', label: 'Read-only check' },
          ...modes.map(id => ({ id, label: modeLabels[id] })),
        ]}
        messages={notesOf('mode')}
        onChoose={value => update({ mode: value || undefined })}
        onEdit={value => text('mode', value)}
      />
      <div className="space-y-0.5">
        {own && (
          <InspectorGroup
            title="Session"
            summary={[
              provider ?? 'Same as the workflow',
              step.model,
              step.effort,
            ]
              .filter(Boolean)
              .join(' · ')}
            invalid={noted('provider', 'model', 'effort')}
          >
            <Field
              id={fieldId('provider')}
              label="Provider"
              layout="inline"
              className={inlineFieldClass}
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
                <SelectTrigger
                  size="sm"
                  id={fieldId('provider')}
                  className="w-full"
                >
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
                  fixed=""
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
                  fixed=""
                  options={efforts}
                  emptyLabel="Provider default"
                  canClear
                  onChoose={effort => update({ effort: effort || undefined })}
                  onEdit={effort => text('effort', effort)}
                />
              </>
            )}
          </InspectorGroup>
        )}
        {readOnlyTurn && (
          <InspectorGroup
            title="Commands"
            summary={
              step.commands?.length
                ? counted(step.commands.length, 'prefix', 'prefixes')
                : 'None'
            }
            invalid={noted('commands')}
          >
            <Field
              id={fieldId('commands')}
              label="Approved prefixes"
              tip="One per line, such as gh pr view. The read-only turn may run commands that start with one of them."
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
          </InspectorGroup>
        )}
        {working && (
          <InspectorGroup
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
            invalid={noted('directory', 'repository', 'worktree')}
          >
            <Field
              id={fieldId('directory')}
              label="Folder"
              layout="inline"
              className={inlineFieldClass}
              messages={notesOf('directory')}
            >
              <Input
                id={fieldId('directory')}
                size="sm"
                value={step.directory ?? ''}
                placeholder="Run folder"
                onChange={event => text('directory', event.target.value)}
              />
            </Field>
            <Field
              id={fieldId('repository')}
              label="Repository"
              layout="inline"
              className={inlineFieldClass}
              tip="A repository tracked on this computer, as owner/name."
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
            <Field
              id={fieldId('worktree')}
              label="Checkout"
              layout="inline"
              className={inlineFieldClass}
              as="span"
            >
              <SegmentedControl
                label="Checkout"
                size="sm"
                fullWidth
                value={step.worktree ? 'worktree' : 'folder'}
                options={[
                  { value: 'folder', label: 'Folder' },
                  { value: 'worktree', label: 'Worktree' },
                ]}
                onChange={value =>
                  update({ worktree: value === 'worktree' || undefined })
                }
              />
            </Field>
          </InspectorGroup>
        )}
        <InspectorGroup
          title="Capabilities"
          summary={
            [
              step.browser ? 'Browser' : null,
              step.session_control ? 'Session control' : null,
              narrowed(step.skills, 'skill', 'skills'),
              narrowed(step.mcp, 'MCP', 'MCP'),
              step.hooks === false ? 'Hooks off' : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Everything on this computer'
          }
          invalid={noted(
            'browser',
            'session_control',
            'hooks',
            'skills',
            'mcp',
          )}
        >
          <Field
            id={fieldId('capabilities')}
            label="Allow"
            tip="Browser needs a step and workflow from your own workflows folder, or the project browser setting on this computer. Session control lets the agent start workers, sessions and workflows within this computer’s limits. Hooks stay off in read-only turns."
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
                {
                  value: 'browser',
                  label: 'Browser',
                  disabled: !working,
                  title: working ? undefined : OWN_SESSION_NOTE,
                },
                {
                  value: 'session_control',
                  label: 'Session control',
                  disabled: !working,
                  title: working ? undefined : OWN_SESSION_NOTE,
                },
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
            id={fieldId('skills')}
            label="Skills"
            layout="inline"
            className={inlineFieldClass}
            tip="Empty offers every skill on this computer. Names separated by commas narrow the step; none turns them off."
            messages={notesOf('skills')}
          >
            <Input
              id={fieldId('skills')}
              size="sm"
              value={skills}
              placeholder="All skills"
              onChange={event => {
                setSkills(event.target.value);
                update({ skills: readList(event.target.value) });
              }}
            />
          </Field>
          <Field
            id={fieldId('mcp')}
            label="MCP servers"
            layout="inline"
            className={inlineFieldClass}
            tip="Empty means every server on this computer. Names separated by commas narrow the step; none turns them off."
            messages={notesOf('mcp')}
          >
            <Input
              id={fieldId('mcp')}
              size="sm"
              value={servers}
              placeholder="All servers"
              onChange={event => {
                setServers(event.target.value);
                update({ mcp: readList(event.target.value) });
              }}
            />
          </Field>
          {skillProvider}
        </InspectorGroup>
        <InspectorGroup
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
              : 'None'
          }
          invalid={noted('criteria', 'verifier', 'attempts')}
        >
          <Field
            id={fieldId('criteria')}
            label="Criteria"
            tip="One per line. A verifier checks the result against them and its findings return as a correction until the attempts run out."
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
                layout="inline"
                className={inlineFieldClass}
                messages={notesOf('verifier')}
              >
                <Select
                  value={verifier}
                  onValueChange={value =>
                    update({
                      verifier:
                        value === NONE
                          ? undefined
                          : value === FRESH
                            ? { runs_in: 'new' }
                            : { provider: providerSchema.parse(value) },
                    })
                  }
                >
                  <SelectTrigger
                    size="sm"
                    id={fieldId('verifier')}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value={NONE}>Same session</SelectItem>
                    <SelectItem value={FRESH}>Fresh session</SelectItem>
                    {providerSchema.options.map(option => (
                      <SelectItem key={option} value={option}>
                        Fresh session · {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                id={fieldId('attempts')}
                label="Attempts"
                layout="inline"
                className={inlineFieldClass}
                messages={notesOf('attempts')}
              >
                <Input
                  id={fieldId('attempts')}
                  size="sm"
                  type="number"
                  min={1}
                  max={agentTaskLimits.attempts}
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
        </InspectorGroup>
        <InspectorGroup
          title="Outputs"
          summary={step.outputs ? Object.keys(step.outputs).join(', ') : 'None'}
          invalid={noted('outputs')}
        >
          <Field
            id={fieldId('outputs')}
            label="Named outputs"
            tip={`One per line as name: type. Types: ${AGENT_OUTPUT_TYPES.join(', ')}. Later steps read them in conditions, templates and fan-outs.`}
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
        </InspectorGroup>
        {children}
      </div>
    </div>
  );
}
