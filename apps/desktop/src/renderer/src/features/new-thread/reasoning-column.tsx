import { Check } from 'lucide-react';
import type { Provider, ProviderState } from '@/entities/session';
import { Badge } from '@/shared/ui/badge';
import { ListRow } from '@/shared/ui/list-row';
import { StatusMessage } from '@/shared/ui/status-message';
import { Hint } from '@/shared/ui/tooltip';
import { claudeEfforts, modelEfforts } from './reasoning-effort';
import { providerEffortOptions, selectedOption } from './provider-options';
import { Text } from '@/shared/ui/text';
import { PanelStrip } from '@/shared/ui/panel';

type Props = {
  provider: Provider;
  claudeEffort: boolean;
  state: ProviderState;
  model: string;
  modelLabel: string;
  selected: string;
  onChoose: (effort: string) => void;
};

const claudeSessionOnly =
  'Claude Code effort can be chosen for sessions. This flow uses the CLI default.';

export function ReasoningColumn({
  provider,
  claudeEffort,
  state,
  model,
  modelLabel,
  selected,
  onChoose,
}: Props) {
  const support = state.status?.effort;
  const sessionOnly = provider === 'Claude Code' && !claudeEffort;
  const levels =
    support?.status === 'per-model' && !sessionOnly
      ? provider === 'Claude Code'
        ? claudeEfforts(state, model)
        : (modelEfforts(state, model)?.options ?? [])
      : [];
  const efforts = providerEffortOptions(state.status, model, levels);
  const selection = selectedOption(efforts, selected);
  const notice = sessionOnly
    ? claudeSessionOnly
    : support?.status === 'unsupported'
      ? support.reason
      : support
        ? 'This model reports no reasoning options.'
        : 'Reasoning options appear after the provider is checked.';
  return (
    <div
      role="group"
      aria-label="Reasoning"
      data-effort-support={
        sessionOnly ? 'session-only' : (support?.status ?? 'unknown')
      }
      className="flex w-40 shrink-0 flex-col"
    >
      <PanelStrip className="flex h-9 items-center justify-between gap-1 px-2 py-0">
        <Text size="xs" weight="medium" tone="muted">
          Reasoning
        </Text>
        <Text
          size="xs"
          weight="medium"
          tone="default"
          className="min-w-0 truncate"
        >
          {modelLabel}
        </Text>
      </PanelStrip>
      {efforts.length ? (
        <div
          role="group"
          aria-label="Reasoning effort"
          className="flex flex-col p-1"
        >
          {efforts.map(option => {
            const id = option.resolvedId ?? option.id;
            const isSelected = option === selection;
            const label =
              levels.find(level => level.id === id)?.description ||
              option.label;
            return (
              <Hint
                key={option.id || 'default'}
                label={
                  option.assumed ? (
                    <span>
                      {label} <Text tone="muted">(assumed)</Text>
                    </span>
                  ) : (
                    label
                  )
                }
                side="right"
              >
                <ListRow
                  selected={isSelected}
                  title={option.label}
                  trailing={
                    <>
                      {option.resolvedId && <Badge size="xs">Default</Badge>}
                      {isSelected && (
                        <Text tone="default" className="flex">
                          <Check aria-hidden="true" className="size-3.5" />
                        </Text>
                      )}
                    </>
                  }
                  onClick={() => onChoose(option.id)}
                  mainProps={{
                    'aria-pressed': isSelected,
                    'aria-current': undefined,
                    ...{
                      'data-effort': id || 'default',
                      'data-default': !option.id || undefined,
                    },
                  }}
                />
              </Hint>
            );
          })}
        </div>
      ) : (
        <StatusMessage className="px-3 py-3">{notice}</StatusMessage>
      )}
    </div>
  );
}
