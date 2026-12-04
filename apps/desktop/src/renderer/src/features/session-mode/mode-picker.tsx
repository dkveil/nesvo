import { useState, type ReactNode } from 'react';
import type { Provider } from '@/entities/session';
import { Badge } from '@/shared/ui/badge';
import { Chip } from '@/shared/ui/chip';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { HelperText } from '@/shared/ui/helper-text';
import { KeyCombo } from '@/shared/ui/kbd';
import { Listbox } from '@/shared/ui/listbox';
import { SectionLabel } from '@/shared/ui/section-label';
import { StatusDot } from '@/shared/ui/status-dot';
import { Text } from '@/shared/ui/text';
import { ModeChoiceIcon } from './mode-choice-icon';
import { choiceDescription, choiceLabel } from './mode-choice-labels';
import {
  MODE_CYCLE_SHORTCUT,
  MODE_ORDER,
  type ModeChoice,
} from './mode-choices';

export type ModePickerProps = {
  provider: Provider;
  offered: ModeChoice[];
  refusals?: Partial<Record<ModeChoice, string>>;
  value: ModeChoice;
  pending?: ModeChoice | null;
  lockedReason?: string;
  note?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  children?: ReactNode;
  onChange: (choice: ModeChoice) => void;
};

export function ModePicker({
  provider,
  offered,
  refusals = {},
  value,
  pending = null,
  lockedReason = '',
  note,
  disabled = false,
  size,
  children,
  onChange,
}: ModePickerProps) {
  const [open, setOpen] = useState(false);
  const chosen = pending ?? value;
  const waiting = chosen !== value;
  const label = choiceLabel(provider, chosen);
  const listed = new Set([
    ...(offered.includes(value) || value === 'full-access' ? [] : [value]),
    ...offered,
    ...(Object.keys(refusals) as ModeChoice[]),
  ]);
  const choices = MODE_ORDER.filter(choice => listed.has(choice));
  return (
    <ChipPicker
      label="Mode"
      open={open}
      onOpenChange={setOpen}
      hint={`Mode: ${label}${waiting ? ', from the next turn' : ''}${lockedReason ? `. ${lockedReason}` : ''}`}
      shortcut={lockedReason ? undefined : MODE_CYCLE_SHORTCUT}
      trigger={
        <Chip
          disabled={disabled}
          aria-label="Mode"
          size={size}
          data-mode={chosen}
          data-pending={waiting || undefined}
          icon={<ModeChoiceIcon choice={chosen} aria-hidden="true" />}
          className="min-w-0"
        >
          {chosen === 'full-access' ? (
            <Badge size="sm" tone="warning">
              {label}
            </Badge>
          ) : (
            <span>{label}</span>
          )}
          {waiting && (
            <Text
              tone="info"
              className="inline-flex shrink-0 items-center gap-1"
            >
              <StatusDot tone="info" label="Applies next turn" />
              <Text size="2xs">Next turn</Text>
            </Text>
          )}
        </Chip>
      }
      header={<SectionLabel>Mode</SectionLabel>}
      footer={
        <>
          <HelperText className="truncate">
            {lockedReason ? `${lockedReason}.` : (note ?? 'Cycle modes')}
          </HelperText>
          {!lockedReason && <KeyCombo keys={MODE_CYCLE_SHORTCUT} />}
        </>
      }
      className="p-1 pt-0"
    >
      <Listbox
        label="Mode"
        value={chosen}
        onSelect={next => {
          setOpen(false);
          onChange(next);
        }}
        options={choices.map(choice => ({
          value: choice,
          label: choiceLabel(provider, choice),
          description:
            (!offered.includes(choice) && refusals[choice]) ||
            choiceDescription(provider, choice),
          wrapDescription: true,
          icon: <ModeChoiceIcon choice={choice} aria-hidden="true" />,
          disabled: !!lockedReason || !offered.includes(choice),
          attributes: { 'data-mode': choice },
        }))}
      />
      {children}
    </ChipPicker>
  );
}
