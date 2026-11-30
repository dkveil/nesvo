import { useState } from 'react';
import { ComputerSelect } from '@/entities/computer/computer-select';
import { ProviderSelect } from '@/entities/session/provider-select';
import { Field, FieldMessages } from '@/shared/ui/field';
import { FolderPicker } from '@/shared/ui/folder-picker';
import { Label } from '@/shared/ui/label';
import { PathInput } from '@/shared/ui/path-input';
import { SavedInField } from '@/shared/ui/saved-in-field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { SelectField } from '@/shared/ui/select-field';
import { type DefinitionScope, type Provider } from '@nesvo/contracts';
import { Specimen, SpecimenRow } from './specimen';

const SAMPLE_PATH =
  'C:/Projects/sample-app/src/renderer/review/fixtures/presentation.tsx';

export function SelectSpecimens() {
  const [computer, setComputer] = useState('local');
  const [provider, setProvider] = useState<Provider | 'last-used'>('last-used');
  return (
    <Specimen
      title="Select, ComputerSelect and ProviderSelect"
      source="shared/ui/select.tsx"
    >
      <SpecimenRow label="Select">
        {(
          [
            { position: 'item-aligned', size: 'sm', variant: 'default' },
            { position: 'popper', size: 'md', variant: 'ghost' },
            { position: 'popper', size: 'lg', variant: 'default' },
          ] as const
        ).map(({ position, size, variant }) => (
          <Select key={size} defaultValue="main">
            <SelectTrigger
              size={size}
              variant={variant}
              aria-label={`Branch (${position}, ${size})`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position={position}>
              <SelectItem value="main" description="Default branch">
                main
              </SelectItem>
              <SelectItem value="retired" disabled>
                retired
              </SelectItem>
              <SelectSeparator />
              {Array.from({ length: 18 }, (_, index) => (
                <SelectItem key={index} value={`review-${index + 1}`}>
                  review-{index + 1}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ))}
      </SpecimenRow>
      <SpecimenRow label="ComputerSelect">
        <ComputerSelect
          computers={[
            { id: 'local', name: 'Local', status: 'connected' },
            { id: 'build', name: 'Build Server', status: 'disconnected' },
            { id: 'worker', name: 'Worker', status: 'connecting' },
            { id: 'docs', name: 'Docs Server', status: 'syncing' },
            { id: 'tests', name: 'Test Runner', status: 'error' },
          ]}
          value={computer}
          onChange={setComputer}
        />
      </SpecimenRow>
      <SpecimenRow label="Single computer">
        <ComputerSelect
          computers={[{ id: 'local', name: 'Local', status: 'connected' }]}
          value="local"
          onChange={setComputer}
          hideSingle
        />
        <span className="helper-text">
          The picker is hidden when only Local is available.
        </span>
      </SpecimenRow>
      <SpecimenRow label="ProviderSelect">
        <ProviderSelect
          value={provider}
          onChange={setProvider}
          aria-label="Sample provider"
          leadingOptions={[{ value: 'last-used', label: 'Last used' }]}
        />
        <ProviderSelect
          aria-label="Restricted provider"
          value="Codex"
          providers={['Codex']}
          onChange={setProvider}
        />
      </SpecimenRow>
      <SelectField
        id="catalog-value-label"
        label="Model alias"
        valueLabel="Recommended"
        defaultValue="sample"
        field={{ hint: 'The label resolves to the current recommended model.' }}
        options={[{ value: 'sample', label: 'Sample model' }]}
      />
    </Specimen>
  );
}

export function RelatedFields() {
  const [folder, setFolder] = useState<string | null>(null);
  const [path, setPath] = useState(SAMPLE_PATH);
  const [scope, setScope] = useState<DefinitionScope>('project');
  return (
    <>
      <Specimen title="FolderPicker and PathInput" source="shared/ui">
        <Field
          id="catalog-folder"
          label="Project folder"
          hint="Choose a sample directory."
        >
          <FolderPicker
            id="catalog-folder"
            value={folder}
            chooseDirectory={async () => 'C:/Projects/sample-app'}
            onChange={setFolder}
            describedBy="catalog-folder-hint"
          />
        </Field>
        <div className="space-y-1">
          <Label htmlFor="catalog-path">File path</Label>
          <PathInput
            id="catalog-path"
            value={path}
            size="sm"
            onChange={event => setPath(event.currentTarget.value)}
          />
        </div>
        <PathInput
          aria-label="Medium file path"
          value={path}
          size="md"
          readOnly
        />
        <PathInput
          aria-label="Large, disabled file path"
          value={path}
          size="lg"
          disabled
        />
      </Specimen>
      <Specimen title="SavedInField and FieldMessages" source="shared/ui">
        <SavedInField
          id="catalog-scope"
          scope={scope}
          onChange={setScope}
          projectPath="C:/Projects/sample-app"
          layout="stacked"
          size="sm"
        />
        <SavedInField
          id="catalog-scope-inline"
          scope="global"
          onChange={setScope}
          projectDisabled
          layout="inline"
          size="md"
        />
        <SavedInField
          id="catalog-scope-disabled"
          scope="project"
          disabled
          layout="switch"
          size="lg"
        />
        <Field
          id="catalog-policy"
          label="Validation"
          as="span"
          aside={<span className="helper-text">2 issues</span>}
        >
          <div aria-labelledby="catalog-policy-label">
            <FieldMessages
              id="catalog-policy-notes"
              messages={[
                { severity: 'error', message: 'A project is required.' },
                {
                  severity: 'warning',
                  message: 'The selected computer is offline.',
                },
              ]}
            />
          </div>
        </Field>
      </Specimen>
    </>
  );
}
