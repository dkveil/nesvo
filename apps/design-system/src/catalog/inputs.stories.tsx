import type { Meta, StoryObj } from '@storybook/react-vite';
import { RelatedFields, SelectSpecimens } from './input-examples';
import type { Provider } from '@nesvo/contracts';
import { ComputerSelect } from '@/entities/computer/computer-select';
import { ProviderSelect } from '@/entities/session/provider-select';
import { PathInput } from '@/shared/ui/path-input';
import { useState } from 'react';
import { GitBranch, Link2, List, Rows3 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { SearchField } from '@/shared/ui/search-field';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { SelectField } from '@/shared/ui/select-field';
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';
import {
  CatalogSection,
  Specimen,
  SpecimenRow,
  StateCaption,
} from './specimen';

const SIZES = ['sm', 'md', 'lg'] as const;

function SearchFields() {
  const [query, setQuery] = useState('sample');
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <StateCaption label="field · with clear">
        <div className="w-64">
          <SearchField
            aria-label="Search files"
            placeholder="Search files"
            value={query}
            onChange={event => setQuery(event.target.value)}
            onClear={() => setQuery('')}
          />
        </div>
      </StateCaption>
      <StateCaption label="field · shortcut">
        <div className="w-64">
          <SearchField
            aria-label="Search settings"
            placeholder="Search"
            shortcut="/"
          />
        </div>
      </StateCaption>
      <StateCaption label="field · sidebar">
        <div className="w-64 rounded-control bg-sidebar p-1">
          <SearchField
            sidebar
            aria-label="Search sessions"
            placeholder="Search sessions"
            shortcut="Ctrl K"
          />
        </div>
      </StateCaption>
      <StateCaption label="field · icon · trailing action">
        <div className="w-64">
          <SearchField
            icon={<Link2 />}
            aria-label="Open by link"
            placeholder="Paste a sample link"
            defaultValue="sample/repository#42"
            trailing={
              <Button variant="ghost" size="xs">
                Open
              </Button>
            }
          />
        </div>
      </StateCaption>
      <StateCaption label="bar">
        <div className="w-96 rounded-surface border bg-popover">
          <SearchField
            variant="bar"
            aria-label="Search history"
            placeholder="Search all sessions"
          />
        </div>
      </StateCaption>
    </div>
  );
}

function Selections() {
  const [view, setView] = useState<'list' | 'tree'>('list');
  const [repeat, setRepeat] = useState<'interval' | 'daily' | 'weekly'>(
    'daily',
  );
  const [days, setDays] = useState<string[]>(['mon', 'wed']);
  const [phase, setPhase] = useState<'plan' | 'done' | 'push'>('plan');
  const [checked, setChecked] = useState<boolean | 'indeterminate'>(true);
  const [optionalView, setOptionalView] = useState<'list' | 'tree' | null>(
    null,
  );
  const [enabled, setEnabled] = useState(true);
  return (
    <>
      <Specimen
        title="SegmentedControl"
        source="shared/ui/segmented-control.tsx"
      >
        <SpecimenRow label="sm · single">
          <SegmentedControl
            label="View"
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: 'List', icon: <List /> },
              { value: 'tree', label: 'Tree', icon: <Rows3 /> },
            ]}
          />
          <SegmentedControl
            label="View (icons)"
            iconOnly
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: 'List', icon: <List /> },
              { value: 'tree', label: 'Tree', icon: <Rows3 /> },
            ]}
          />
        </SpecimenRow>
        <SpecimenRow label="vertical · icons">
          <SegmentedControl
            label="View (vertical)"
            iconOnly
            size="md"
            vertical
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: 'List', icon: <List /> },
              { value: 'tree', label: 'Tree', icon: <Rows3 /> },
            ]}
          />
        </SpecimenRow>
        <SpecimenRow label="icons · counts · tooltips">
          <SegmentedControl
            label="Status filter"
            value={repeat}
            onChange={setRepeat}
            options={[
              { value: 'interval', label: 'All' },
              {
                value: 'daily',
                label: '3',
                icon: <List />,
                tooltip: 'Sample filter',
                ariaLabel: 'Sample filter (3)',
              },
              {
                value: 'weekly',
                label: '',
                icon: <Rows3 />,
                tooltip: 'Empty filter',
                ariaLabel: 'Empty filter (0)',
              },
            ]}
          />
        </SpecimenRow>
        <SpecimenRow label="md · counts">
          <SegmentedControl
            label="Repeat"
            size="md"
            value={repeat}
            onChange={setRepeat}
            options={[
              { value: 'interval', label: 'Interval' },
              { value: 'daily', label: 'Daily', count: 3 },
              { value: 'weekly', label: 'Weekly', count: 1 },
            ]}
          />
        </SpecimenRow>
        <SpecimenRow label="single · no selection">
          <SegmentedControl
            label="Optional view"
            mode="single"
            size="sm"
            value={optionalView}
            onChange={setOptionalView}
            describedBy="catalog-optional-view"
            options={[
              { value: 'list', label: 'List' },
              { value: 'tree', label: 'Tree' },
            ]}
          />
          <span id="catalog-optional-view" className="helper-text">
            Choose a view.
          </span>
        </SpecimenRow>
        <SpecimenRow label="multiple">
          <SegmentedControl
            label="Days"
            mode="multiple"
            value={days}
            onChange={setDays}
            options={['mon', 'tue', 'wed', 'thu', 'fri'].map(day => ({
              value: day,
              label: day.charAt(0).toUpperCase() + day.slice(1),
            }))}
          />
        </SpecimenRow>
        <SpecimenRow label="full width · invalid">
          <div className="w-80">
            <SegmentedControl
              label="Phase"
              fullWidth
              invalid
              value={phase}
              onChange={setPhase}
              options={[
                { value: 'plan', label: 'Plan' },
                { value: 'done', label: 'Before done' },
                {
                  value: 'push',
                  label: 'Before push',
                  disabled: true,
                  tooltip: 'Select a repository first.',
                },
              ]}
            />
          </div>
        </SpecimenRow>
        <SpecimenRow label="disabled">
          <SegmentedControl
            label="View (disabled)"
            disabled
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: 'List' },
              { value: 'tree', label: 'Tree' },
            ]}
          />
        </SpecimenRow>
      </Specimen>
      <Specimen title="Checkbox and Switch" source="checkbox.tsx · switch.tsx">
        <SpecimenRow label="checkbox" className="gap-5">
          <Label className="gap-2 text-ui font-normal">
            <Checkbox checked={checked} onCheckedChange={setChecked} />
            Viewed
          </Label>
          <Label className="gap-2 text-ui font-normal">
            <Checkbox checked="indeterminate" />
            Some files
          </Label>
          <Label className="gap-2 text-ui font-normal">
            <Checkbox />
            Unchecked
          </Label>
          <Label className="gap-2 text-ui font-normal">
            <Checkbox data-preview-focus="" />
            Focus
          </Label>
          <Label className="gap-2 text-ui font-normal">
            <Checkbox disabled checked />
            Disabled
          </Label>
        </SpecimenRow>
        <SpecimenRow label="switch" className="gap-5">
          <Label className="gap-2 text-ui font-normal">
            <Switch checked={enabled} onCheckedChange={setEnabled} />
            Use my hooks
          </Label>
          <Label className="gap-2 text-ui font-normal">
            <Switch data-preview-focus="" />
            Focus
          </Label>
          <Label className="gap-2 text-ui font-normal">
            <Switch disabled />
            Disabled
          </Label>
        </SpecimenRow>
      </Specimen>
    </>
  );
}

function InputsSection() {
  const [computer, setComputer] = useState('local');
  const [provider, setProvider] = useState<Provider>('Codex');
  return (
    <CatalogSection
      id="inputs"
      title="Inputs"
      description="Text entry, search, choice and toggles. Every control shares the size scale and the inset focus ring."
    >
      <Specimen title="Input" source="shared/ui/input.tsx">
        {SIZES.map(size => (
          <SpecimenRow key={size} label={size}>
            <Input
              size={size}
              aria-label={`Sample ${size} input`}
              placeholder="Session name"
              className="w-56"
            />
          </SpecimenRow>
        ))}
        <SpecimenRow label="states" className="items-start gap-4">
          <StateCaption label="focus">
            <Input
              aria-label="Focused input"
              defaultValue="sample-branch"
              data-preview-focus=""
              className="w-44"
            />
          </StateCaption>
          <StateCaption label="invalid">
            <Input
              aria-label="Invalid input"
              defaultValue="bad name!"
              aria-invalid
              className="w-44"
            />
          </StateCaption>
          <StateCaption label="disabled">
            <Input
              aria-label="Disabled input"
              defaultValue="read only"
              disabled
              className="w-44"
            />
          </StateCaption>
          <StateCaption label="mono (template value)">
            <Input
              mono
              aria-label="Template value"
              defaultValue="{{ item.model }}"
              className="w-44"
            />
          </StateCaption>
          <StateCaption label="ghost (inline title)">
            <Input
              variant="ghost"
              aria-label="Inline title"
              defaultValue="Sample session"
              className="w-44 font-medium"
            />
          </StateCaption>
        </SpecimenRow>
      </Specimen>
      <Specimen title="Textarea" source="shared/ui/textarea.tsx">
        <div className="grid gap-3 md:grid-cols-2">
          <Textarea
            aria-label="Sample textarea"
            size="sm"
            resize="none"
            placeholder="Describe the check this step runs"
          />
          <Textarea
            aria-label="Invalid textarea"
            size="md"
            aria-invalid
            defaultValue="This sample text is too long for the field."
          />
          <Textarea
            aria-label="Monospaced textarea"
            mono
            resize="none"
            placeholder="KEY=value"
          />
          <Textarea
            aria-label="Disabled textarea"
            disabled
            value="Sample content"
          />
        </div>
      </Specimen>
      <Specimen title="SearchField" source="shared/ui/search-field.tsx">
        <SearchFields />
      </Specimen>
      <Specimen title="SelectField" source="shared/ui/select-field.tsx">
        <SpecimenRow label="sm · md · ghost">
          {SIZES.map(size => (
            <SelectField
              key={size}
              defaultValue="main"
              size={size}
              variant="default"
              aria-label={`Branch ${size}`}
              fullWidth={false}
              options={[
                {
                  value: 'main',
                  label: 'main',
                  icon: <GitBranch />,
                  description: 'Repository default',
                },
                { value: 'feature', label: 'sample/feature' },
                { value: 'fix', label: 'sample/fix (locked)', disabled: true },
              ]}
            />
          ))}
          <SelectField
            defaultValue="week"
            variant="ghost"
            aria-label="Period"
            fullWidth={false}
            options={[
              { value: 'day', label: 'Today' },
              { value: 'week', label: 'This week' },
              { value: 'month', label: 'This month' },
            ]}
          />
          <SelectField
            aria-label="Disabled select"
            disabled
            placeholder="Disabled"
            fullWidth={false}
            options={[{ value: 'none', label: 'None' }]}
          />
        </SpecimenRow>
      </Specimen>
      <SelectSpecimens />
      <RelatedFields />
      <Selections />
      <Specimen title="Field" source="shared/ui/field.tsx">
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            id="catalog-field-name"
            label="Step name"
            hint="Shown on the canvas and in run history."
          >
            <Input id="catalog-field-name" defaultValue="Lint" />
          </Field>
          <Field
            id="catalog-field-command"
            label="Command"
            messages={[
              { severity: 'error', message: 'Enter a command to run.' },
              {
                severity: 'warning',
                message: 'Used by 2 other sample workflows.',
              },
            ]}
          >
            <Input
              id="catalog-field-command"
              aria-invalid
              aria-describedby="catalog-field-command-messages"
            />
          </Field>
          <Field
            id="catalog-field-tip"
            label="Tip"
            layout="inline"
            tip="The explanation sits in a tooltip beside the label."
            className="md:col-span-2"
          >
            <Input id="catalog-field-tip" defaultValue="sample value" />
          </Field>
          <Field
            id="catalog-field-inline"
            label="Inline layout"
            layout="inline"
            className="md:col-span-2"
          >
            <Input id="catalog-field-inline" defaultValue="sample value" />
          </Field>
          <Field
            id="catalog-field-switch"
            label="Switch layout"
            hint="The label and hint on the left, the switch on the right."
            layout="switch"
            className="md:col-span-2"
          >
            <Switch
              id="catalog-field-switch"
              aria-describedby="catalog-field-switch-hint"
              defaultChecked
            />
          </Field>
        </div>
      </Specimen>
      <Specimen
        title="ComputerSelect and ProviderSelect"
        source="entities/computer, entities/session"
      >
        <SpecimenRow label="form controls">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={event => event.preventDefault()}
          >
            <ComputerSelect
              id="catalog-field-computer"
              label="Computer"
              className="w-44"
              value={computer}
              onChange={setComputer}
              computers={[
                { id: 'local', name: 'Local', status: 'connected' },
                { id: 'vps', name: 'Sample VPS', status: 'disconnected' },
              ]}
            />
            <ProviderSelect
              id="catalog-field-provider"
              label="Provider"
              className="w-36"
              value={provider}
              onChange={setProvider}
            />
            <Field id="catalog-field-folder" label="Project folder">
              <PathInput
                id="catalog-field-folder"
                size="md"
                value="~/projects/sample"
                readOnly
              />
            </Field>
            <Button type="submit" variant="outline" size="md">
              Load
            </Button>
          </form>
        </SpecimenRow>
      </Specimen>
    </CatalogSection>
  );
}

const meta = {
  title: 'Catalog/Inputs',
  component: InputsSection,
} satisfies Meta<typeof InputsSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
