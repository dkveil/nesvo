import { Import, Monitor, Plus } from 'lucide-react';
import {
  ComputerGlyph,
  ComputerStatus,
} from '@/entities/computer/computer-status';
import { computerStatusLabels } from '@/entities/computer/computer-options';
import type { Computer } from '@nesvo/contracts';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Chip } from '@/shared/ui/chip';
import { Text } from '@/shared/ui/text';

type Props = {
  computers: Computer[];
  defaultFolders?: Readonly<Record<string, string | null>>;
  hostId: string;
  disabled?: boolean;
  onChange: (hostId: string) => void;
  onManageComputers?: () => void;
  onImportConversation?: () => void;
};

export function HostPicker({
  computers,
  defaultFolders = {},
  hostId,
  disabled = false,
  onChange,
  onManageComputers,
  onImportConversation,
}: Props) {
  const computer = computers.find(item => item.id === hostId);
  const connected = computer?.status === 'connected';
  return (
    <DropdownMenu modal={!onImportConversation}>
      <DropdownMenuTrigger asChild>
        <Chip
          disabled={disabled}
          aria-label="Run on"
          icon={<Monitor aria-hidden="true" />}
        >
          <span>{computer?.name ?? 'Local'}</span>
          {!connected && (
            <span className="shrink-0">
              · {computerStatusLabels[computer?.status ?? 'disconnected']}
            </span>
          )}
        </Chip>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        collisionPadding={12}
        aria-label="Run on"
        className="w-72"
      >
        <DropdownMenuLabel>Run on</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          aria-label="Computer"
          value={hostId}
          onValueChange={onChange}
        >
          {computers.map(item => (
            <DropdownMenuRadioItem key={item.id} value={item.id}>
              <ComputerGlyph remote={item.id !== 'local'} />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{item.name}</span>
                {defaultFolders[item.id] && (
                  <Text mono size="2xs" tone="muted" className="block truncate">
                    {defaultFolders[item.id]}
                  </Text>
                )}
              </span>
              <ComputerStatus status={item.status} hideConnected />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        {onImportConversation && (
          <DropdownMenuItem onSelect={onImportConversation}>
            <Import />
            Import conversation…
          </DropdownMenuItem>
        )}
        {onManageComputers && (
          <DropdownMenuItem onSelect={onManageComputers}>
            <Plus />
            Add to another machine
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
