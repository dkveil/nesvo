import { useState } from 'react';
import { Field } from '@/shared/ui/field';
import { SelectField } from '@/shared/ui/select-field';
import { writableMode, type AutomationValues } from './automation-form';
import type { AutomationEditorState } from './use-automation-editor';

const templates = [
  {
    name: 'Daily error triage',
    prompt:
      'Read the error dashboard I specified in the task spec. Summarize current issues by stable ID and prioritize follow-up.',
    time: '08:30',
    scheduleKind: 'daily',
    browser: true,
  },
  {
    name: 'Dependency update maintenance',
    prompt:
      'Find open dependency-update pull requests in this repository. In the session worktree, prepare updates to address conflicts and failing checks. Summarize the changes and tests.',
    time: '10:00',
    scheduleKind: 'daily',
    mode: 'accept-edits',
  },
  {
    name: 'Morning plan',
    prompt:
      'Review upcoming commitments and open work using the sources available to this session. Propose a short, prioritized plan with any decisions needed.',
    time: '09:00',
  },
  {
    name: 'Day summary',
    prompt:
      'Summarize completed work, open decisions and the next actions based on the information available to this session.',
    time: '17:00',
  },
  {
    name: 'Weekly Git summary',
    prompt:
      'Read the last week of Git history in this checkout. Summarize completed work by theme and note follow-ups supported by the history.',
    time: '16:00',
    scheduleKind: 'weekly',
    weekday: 5,
  },
] as const satisfies readonly Partial<AutomationValues>[];

export function RitualTemplates({ editor }: { editor: AutomationEditorState }) {
  const [selected, setSelected] = useState('');
  if (
    !editor.supportsRituals ||
    editor.editing ||
    editor.values.reviewMode ||
    editor.values.workflow
  )
    return null;
  return (
    <Field
      id="ritual-template"
      label="Starter template"
      hint="Templates start paused."
    >
      <SelectField
        id="ritual-template"
        size="md"
        placeholder="Choose a template"
        value={selected}
        disabled={editor.pending}
        onValueChange={name => {
          const template = templates.find(item => item.name === name);
          if (!template) return;
          setSelected(name);
          editor.change({
            checkEnabled: false,
            redCi: false,
            browser: false,
            mode: 'read-only',
            scheduleKind: 'weekdays',
            ...template,
            ...('mode' in template
              ? { mode: writableMode(editor.values.provider) }
              : {}),
            promptSkill: undefined,
            active: false,
          });
        }}
        options={templates.map(item => ({
          value: item.name,
          label: item.name,
          description: [
            item.time,
            'scheduleKind' in item
              ? item.scheduleKind === 'daily'
                ? 'Daily'
                : 'Weekly'
              : 'Weekdays',
            'browser' in item
              ? 'Browser'
              : 'mode' in item
                ? 'Worktree'
                : undefined,
          ]
            .filter(Boolean)
            .join(' \u00b7 '),
        }))}
      />
    </Field>
  );
}
