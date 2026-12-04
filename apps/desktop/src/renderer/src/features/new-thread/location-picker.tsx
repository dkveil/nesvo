import { PathInput } from '@/shared/ui/path-input';
import { useRef, useState, type ReactNode } from 'react';
import { FolderOpen, GitFork } from 'lucide-react';
import { directoryLabel } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { Chip } from '@/shared/ui/chip';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';
import type { WorktreeTarget } from './worktree-options';

type LocationTarget = WorktreeTarget | 'isolated';

type Props = {
  directory: string;
  defaultDirectory?: string | null;
  computerName: string;
  disabled?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (directory: string) => void;
  label?: string;
  worktreeLabel?: string;
  target?: WorktreeTarget;
  targets?: WorktreeTarget[];
  onTargetChange?: (target: WorktreeTarget) => void;
  children?: ReactNode;
};

const targetLabels: Record<LocationTarget, string> = {
  folder: 'This folder',
  new: 'New worktree',
  existing: 'Existing worktree',
  isolated: 'Isolated',
};

export function LocationPicker({
  directory,
  defaultDirectory = null,
  computerName,
  disabled = false,
  open,
  onOpenChange,
  onChange,
  label = 'Location',
  worktreeLabel,
  target = 'folder',
  targets = ['folder'],
  onTargetChange,
  children,
}: Props) {
  const [draft, setDraft] = useState(directory);
  const [isolatedChoice, setIsolatedChoice] = useState<boolean | null>(null);
  const lastFolder = useRef(directory);
  const pathInput = useRef<HTMLInputElement>(null);
  const project = directory.trim() ? directoryLabel(directory.trim()) : '';
  const isolated = isolatedChoice ?? !draft.trim();
  const update = (value: string) => {
    setDraft(value);
    onChange(value.trim());
  };
  const done = () => onOpenChange(false);
  const chooseTarget = (next: LocationTarget) => {
    if (next === 'isolated') {
      if (draft.trim()) lastFolder.current = draft;
      setIsolatedChoice(true);
      update('');
      return;
    }
    setIsolatedChoice(false);
    if (isolated) {
      update(lastFolder.current.trim() || defaultDirectory || '');
      pathInput.current?.focus();
    }
    if (next !== target) onTargetChange?.(next);
  };
  return (
    <ChipPicker
      label={label}
      open={open}
      onOpenChange={next => {
        if (next) {
          setDraft(directory);
          setIsolatedChoice(null);
        }
        onOpenChange(next);
      }}
      side="bottom"
      size="lg"
      hint={directory.trim() || 'Isolated folder on this computer'}
      trigger={
        <Chip
          disabled={disabled}
          aria-label={label}
          icon={
            worktreeLabel ? (
              <GitFork aria-hidden="true" />
            ) : (
              <FolderOpen aria-hidden="true" />
            )
          }
          className="min-w-0"
        >
          <span className="truncate">{project || 'Isolated folder'}</span>
          {worktreeLabel && (
            <span className="max-w-40 shrink-0 truncate">
              · {worktreeLabel}
            </span>
          )}
        </Chip>
      }
      footer={
        defaultDirectory &&
        draft.trim() !== defaultDirectory && (
          <Button
            type="button"
            variant="quiet"
            size="xs"
            onClick={() => {
              setIsolatedChoice(false);
              update(defaultDirectory);
              done();
            }}
          >
            Use default folder
          </Button>
        )
      }
      className="gap-3 p-3"
    >
      <div className="space-y-2">
        <Label htmlFor="thread-directory">Working directory</Label>
        <PathInput
          ref={pathInput}
          size="md"
          id="thread-directory"
          aria-label="Working directory"
          placeholder="Absolute path"
          value={draft}
          autoFocus
          maxLength={4096}
          onChange={event => {
            setIsolatedChoice(null);
            update(event.target.value);
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              done();
            }
          }}
        />
        <HelperText>
          {isolated
            ? `Starts in a new isolated folder on ${computerName}.`
            : `Any folder on ${computerName}.`}
        </HelperText>
        {defaultDirectory && (
          <HelperText data-default-folder breakAnywhere>
            Default folder:{' '}
            <Text mono tone="default">
              {defaultDirectory}
            </Text>
          </HelperText>
        )}
      </div>
      <SegmentedControl
        label="Work in"
        size="md"
        fullWidth
        disabled={disabled}
        value={isolated ? 'isolated' : target}
        onChange={chooseTarget}
        options={[...targets, 'isolated' as const].map(value => ({
          value,
          label: targetLabels[value],
          ...(value === 'isolated'
            ? { ariaLabel: 'Isolated folder', tooltip: 'New isolated folder' }
            : {}),
        }))}
      />
      {!isolated && children}
    </ChipPicker>
  );
}
