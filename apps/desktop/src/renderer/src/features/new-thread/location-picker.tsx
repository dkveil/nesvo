import { PathInput } from '@/shared/ui/path-input';
import { useState, type ReactNode } from 'react';
import { FolderOpen, GitFork } from 'lucide-react';
import { directoryLabel } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { Chip } from '@/shared/ui/chip';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';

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
  children?: ReactNode;
};

type FormProps = {
  directory: string;
  defaultDirectory: string | null;
  computerName: string;
  onChange: (directory: string) => void;
  onDone: () => void;
  children?: ReactNode;
};

function LocationForm({
  directory,
  defaultDirectory,
  computerName,
  onChange,
  onDone,
  children,
}: FormProps) {
  const [draft, setDraft] = useState(directory);
  const update = (value: string) => {
    setDraft(value);
    onChange(value.trim());
  };
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="thread-directory">Working directory</Label>
        <PathInput
          size="md"
          id="thread-directory"
          aria-label="Working directory"
          placeholder="Absolute path, or leave blank"
          value={draft}
          autoFocus
          maxLength={4096}
          onChange={event => update(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              onDone();
            }
          }}
        />
        <HelperText>
          Any folder on {computerName}. A Git repository is not required. Leave
          it blank to start in an isolated folder.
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
      {children}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {defaultDirectory && draft.trim() !== defaultDirectory && (
            <Button
              type="button"
              variant="quiet"
              size="xs"

              onClick={() => {
                update(defaultDirectory);
                onDone();
              }}
            >
              Use default folder
            </Button>
          )}
          <Button
            type="button"
            variant="quiet"
            size="xs"

            onClick={() => {
              update('');
              onDone();
            }}
          >
            Use isolated folder
          </Button>
        </div>
        <Button type="button" size="xs" onClick={onDone}>
          Done
        </Button>
      </div>
    </>
  );
}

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
  children,
}: Props) {
  const project = directory.trim() ? directoryLabel(directory.trim()) : '';
  return (
    <ChipPicker
      label={label}
      open={open}
      onOpenChange={onOpenChange}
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
      className="gap-3 p-3"
    >
      <LocationForm
        directory={directory}
        defaultDirectory={defaultDirectory}
        computerName={computerName}
        onChange={onChange}
        onDone={() => onOpenChange(false)}
      >
        {children}
      </LocationForm>
    </ChipPicker>
  );
}
