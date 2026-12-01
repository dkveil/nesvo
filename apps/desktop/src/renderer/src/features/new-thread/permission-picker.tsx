import { useId, useState } from 'react';
import type { CreateSessionInput } from '@nesvo/contracts';
import {
  ModeIcon,
  modeDescription,
  modeLabel,
  type Provider,
} from '@/entities/session';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { Chip } from '@/shared/ui/chip';
import { Text } from '@/shared/ui/text';
import { SectionLabel } from '@/shared/ui/section-label';

type Mode = CreateSessionInput['mode'];

type Props = {
  provider: Provider;
  modes: Mode[];
  modeRefusals?: Partial<Record<Mode, string>>;
  mode: Mode;
  disabled?: boolean;
  onChange: (mode: Mode) => void;
};

const CLAUDE_READ_ONLY_REASON = 'Claude runs read-only analysis in Nesvo';

export function PermissionPicker({
  provider,
  modes,
  modeRefusals,
  mode,
  disabled = false,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const descriptionId = useId();
  const choices = [
    ...new Set([...modes, ...(Object.keys(modeRefusals ?? {}) as Mode[])]),
  ];
  const planOnly =
    provider === 'Claude Code' && modes.every(option => option === 'read-only');
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Chip
          disabled={disabled}
          aria-label="Permissions"
          icon={<ModeIcon mode={mode} aria-hidden="true" />}
        >
          <span>{modeLabel(provider, mode)}</span>
        </Chip>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        collisionPadding={12}
        aria-label="Permissions"
        size="md"
        padding="sm"
        className="space-y-2 p-2.5"
      >
        <SectionLabel>Permissions</SectionLabel>
        <SegmentedControl
          label="Permission mode"
          size="md"
          fullWidth
          describedBy={descriptionId}
          value={mode}
          onChange={onChange}
          options={choices.map(option => ({
            disabled: !modes.includes(option),
            value: option,
            label: modeLabel(provider, option),
            icon: <ModeIcon mode={option} aria-hidden="true" />,
          }))}
        />
        <Text
          as="div"
          id={descriptionId}
          size="xs"
          tone="muted"
          className="space-y-1"
        >
          <p>{modeDescription(provider, mode)}</p>
          {Object.values(modeRefusals ?? {}).map(reason => (
            <p key={reason} role="note">
              {reason}
            </p>
          ))}
          {planOnly && <p role="note">{CLAUDE_READ_ONLY_REASON}.</p>}
        </Text>
      </PopoverContent>
    </Popover>
  );
}
