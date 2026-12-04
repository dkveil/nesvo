import { Globe, Import, Monitor, Plus } from 'lucide-react';
import {
  ComputerGlyph,
  ComputerStatus,
} from '@/entities/computer/computer-status';
import { computerStatusLabels } from '@/entities/computer/computer-options';
import type { Computer } from '@nesvo/contracts';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Chip } from '@/shared/ui/chip';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { Listbox } from '@/shared/ui/listbox';
import { SectionLabel } from '@/shared/ui/section-label';
import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';

type Props = {
  computers: Computer[];
  defaultFolders?: Readonly<Record<string, string | null>>;
  hostId: string;
  disabled?: boolean;
  browser?: { enabled: boolean; reason: string };
  onChange: (hostId: string) => void;
  onManageComputers?: () => void;
  onImportConversation?: () => void;
};

export function HostPicker({
  computers,
  defaultFolders = {},
  hostId,
  disabled = false,
  browser,
  onChange,
  onManageComputers,
  onImportConversation,
}: Props) {
  const [open, setOpen] = useState(false);
  const computer = computers.find(item => item.id === hostId);
  const connected = computer?.status === 'connected';
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <ChipPicker
      label="Run on"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Chip
          disabled={disabled}
          aria-label="Run on"
          icon={<Monitor aria-hidden="true" />}
        >
          <span>{computer?.name ?? 'Local'}</span>
          {!connected && (
            <Text tone="subtle" className="shrink-0">
              {computerStatusLabels[computer?.status ?? 'disconnected']}
            </Text>
          )}
        </Chip>
      }
      header={<SectionLabel>Run on</SectionLabel>}
      footer={
        (onImportConversation || onManageComputers) && (
          <span className="flex items-center gap-1">
            {onImportConversation && (
              <Button
                type="button"
                variant="quiet"
                size="xs"
                onClick={run(onImportConversation)}
              >
                <Import aria-hidden="true" />
                Import conversation…
              </Button>
            )}
            {onManageComputers && (
              <Button
                type="button"
                variant="quiet"
                size="xs"
                onClick={run(onManageComputers)}
              >
                <Plus aria-hidden="true" />
                Add to another machine
              </Button>
            )}
          </span>
        )
      }
      className="p-1 pt-0"
    >
      <Listbox
        label="Computer"
        options={computers.map(item => ({
          value: item.id,
          label: item.name,
          icon: <ComputerGlyph remote={item.id !== 'local'} />,
          description: defaultFolders[item.id] ? (
            <Text mono>{defaultFolders[item.id]}</Text>
          ) : undefined,
          trailing: <ComputerStatus status={item.status} hideConnected />,
        }))}
        value={hostId}
        onSelect={value => {
          setOpen(false);
          onChange(value);
        }}
      />
      {browser && (
        <HelperText
          data-session-browser={browser.enabled ? 'on' : 'off'}
          className="flex items-start gap-1.5 px-2 pb-1"
        >
          <Globe aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {browser.enabled
              ? 'Browser on. The session can open and read pages.'
              : `Browser off. ${browser.reason}`}
          </span>
        </HelperText>
      )}
    </ChipPicker>
  );
}
