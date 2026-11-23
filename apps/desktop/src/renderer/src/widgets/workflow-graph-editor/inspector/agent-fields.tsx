import { useState } from 'react';
import {
  AGENT_OUTPUT_TYPES,
  providerSchema,
  providerSessionModes,
  sessionModeSchema,
  type AgentOutputType,
} from '@nesvo/contracts';
import type { StepDraft } from '@/entities/workflow-graph';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';
import type { FieldNote } from './field-notes';

const modeLabels = {
  'read-only': 'Read-only',
  supervised: 'Workspace edits',
  'accept-edits': 'Accept edits',
  auto: 'Auto',
  'full-access': 'Full access',
};
const NONE = 'none';

type Props = {
  step: StepDraft;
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

export function AgentFields({ step, fieldId, notesOf, update }: Props) {
  const [outputs, setOutputs] = useState(() => outputsText(step.outputs));
  const [commands, setCommands] = useState(() =>
    (step.commands ?? []).join('\n'),
  );
  const own = step.runs_in === 'new';
  const provider = providerSchema.safeParse(step.provider).data;
  const mode = sessionModeSchema.safeParse(step.mode).data;
  const modes = provider
    ? providerSessionModes[provider]
    : [...new Set(Object.values(providerSessionModes).flat())];
  const working = own && !!step.mode;
  const text = (field: keyof StepDraft, value: string) =>
    update({ [field]: value.trim() ? value : undefined });
  const toggle = (
    field: 'worktree' | 'browser' | 'session_control',
    label: string,
    hint: string,
  ) => (
    <Field
      id={fieldId(field)}
      label={label}
      hint={hint}
      layout="switch"
      messages={notesOf(field)}
    >
      <Switch
        id={fieldId(field)}
        checked={step[field] ?? false}
        onCheckedChange={checked => update({ [field]: checked || undefined })}
      />
    </Field>
  );
  return (
    <div className="space-y-3">
      <Field
        id={fieldId('runs_in')}
        label="Runs in"
        hint={
          own
            ? 'A fresh session for this step. Steps with their own session can run in parallel.'
            : 'A turn in the session that runs the workflow, which keeps its conversation.'
        }
        messages={notesOf('runs_in')}
      >
        <Select
          value={own ? 'new' : 'author'}
          onValueChange={value =>
            update({ runs_in: value === 'new' ? 'new' : undefined })
          }
        >
          <SelectTrigger size="sm" id={fieldId('runs_in')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="author">The workflow session</SelectItem>
            <SelectItem value="new">Its own session</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <Field
        id={fieldId('mode')}
        label="Permission mode"
        hint="Without a mode the turn is read-only and returns a verdict."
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
      {(!step.mode || step.mode === 'read-only') && (
        <Field
          id={fieldId('commands')}
          label="Approved commands"
          hint="One prefix per line, such as gh pr view. A read-only turn may run commands that start with one of them."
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
      )}
      {own && (
        <>
          <Field
            id={fieldId('provider')}
            label="Provider"
            hint="Defaults to the provider of the workflow session."
            messages={notesOf('provider')}
          >
            <Select
              value={provider ?? NONE}
              onValueChange={value =>
                update({ provider: value === NONE ? undefined : value })
              }
            >
              <SelectTrigger size="sm" id={fieldId('provider')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={NONE}>Workflow default</SelectItem>
                {providerSchema.options.map(option => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field
            id={fieldId('model')}
            label="Model"
            hint="Leave empty for the provider default, or enter a model or a template."
            messages={notesOf('model')}
          >
            <Input
              id={fieldId('model')}
              size="sm"
              value={step.model ?? ''}
              placeholder="default"
              onChange={event => text('model', event.target.value)}
            />
          </Field>
          <Field
            id={fieldId('effort')}
            label="Effort"
            messages={notesOf('effort')}
          >
            <Input
              id={fieldId('effort')}
              size="sm"
              value={step.effort ?? ''}
              placeholder="Provider default"
              onChange={event => text('effort', event.target.value)}
            />
          </Field>
        </>
      )}
      {working && (
        <>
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
          {toggle(
            'worktree',
            'Create a worktree',
            'Uses the repository worktree recipe.',
          )}
          {toggle(
            'browser',
            'Use the browser',
            'Needs a step and workflow from your own workflows folder.',
          )}
          {toggle(
            'session_control',
            'Session control',
            'Lets the agent start workers, sessions and workflows within this computer’s limits.',
          )}
          <Field
            id={fieldId('mcp')}
            label="MCP servers"
            hint="Leave empty for every server configured on this computer. Names separated by commas narrow the step; none disables them."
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
          <Field
            id={fieldId('hooks')}
            label="Use my hooks"
            layout="switch"
            messages={notesOf('hooks')}
          >
            <Switch
              id={fieldId('hooks')}
              checked={step.hooks ?? true}
              onCheckedChange={checked =>
                update({ hooks: checked ? undefined : false })
              }
            />
          </Field>
          <Field
            id={fieldId('criteria')}
            label="Acceptance criteria"
            hint="Optional. A verifier checks the result against them; without criteria no verifier runs."
            messages={notesOf('criteria')}
          >
            <Textarea
              id={fieldId('criteria')}
              rows={3}
              value={
                Array.isArray(step.criteria)
                  ? step.criteria.join('\n')
                  : (step.criteria ?? '')
              }
              onChange={event => text('criteria', event.target.value)}
            />
          </Field>
          {step.criteria && (
            <>
              <Field
                id={fieldId('verifier')}
                label="Verifier provider"
                messages={notesOf('verifier')}
              >
                <Select
                  value={step.verifier?.provider ?? NONE}
                  onValueChange={value => {
                    const next = {
                      ...step.verifier,
                      provider:
                        value === NONE
                          ? undefined
                          : providerSchema.parse(value),
                    };
                    update({
                      verifier: Object.values(next).some(Boolean)
                        ? next
                        : undefined,
                    });
                  }}
                >
                  <SelectTrigger size="sm" id={fieldId('verifier')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value={NONE}>Workflow default</SelectItem>
                    {providerSchema.options.map(option => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field id={fieldId('verifier-model')} label="Verifier model">
                <Input
                  id={fieldId('verifier-model')}
                  size="sm"
                  value={step.verifier?.model ?? ''}
                  placeholder="default"
                  onChange={event => {
                    const next = {
                      ...step.verifier,
                      model: event.target.value.trim() || undefined,
                    };
                    update({
                      verifier: Object.values(next).some(Boolean)
                        ? next
                        : undefined,
                    });
                  }}
                />
              </Field>
            </>
          )}
          <Field
            id={fieldId('attempts')}
            label="Attempts"
            hint="Findings return to the same session until the result is accepted or attempts run out."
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
          <Field
            id={fieldId('outputs')}
            label="Outputs"
            hint={`One per line as name: type. Types: ${AGENT_OUTPUT_TYPES.join(', ')}.`}
            messages={notesOf('outputs')}
          >
            <Textarea
              id={fieldId('outputs')}
              rows={2}
              value={outputs}
              placeholder="stages: object-list"
              onChange={event => {
                setOutputs(event.target.value);
                update({ outputs: readOutputs(event.target.value) });
              }}
            />
          </Field>
        </>
      )}
    </div>
  );
}
