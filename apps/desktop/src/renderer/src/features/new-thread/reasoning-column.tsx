import { Check } from 'lucide-react';
import type { Provider, ProviderState } from '@/entities/session';
import { effortLabel } from '@/entities/session';
import { Badge } from '@/shared/ui/badge';
import { ListRow } from '@/shared/ui/list-row';
import { StatusMessage } from '@/shared/ui/status-message';
import { Hint } from '@/shared/ui/tooltip';
import { claudeEfforts, modelEfforts } from './reasoning-effort';
import {
  defaultModelEffort,
  providerOptions,
  selectedOption,
} from './provider-options';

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
  const efforts = levels.length
    ? providerOptions(
        levels.map(option => ({
          id: option.id,
          label: effortLabel(option.id),
        })),
        '',
        defaultModelEffort(state.status, model),
      )
    : [];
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
      className="flex w-40 shrink-0 flex-col border-l"
    >
      <div className="flex h-9 shrink-0 items-center justify-between gap-1 border-b px-2">
        <span className="text-xs font-medium text-muted-foreground">
          Reasoning
        </span>
        <span className="min-w-0 truncate text-xs font-medium text-foreground">
          {modelLabel}
        </span>
      </div>
      {efforts.length ? (
        <div
          role="group"
          aria-label="Reasoning effort"
          className="flex flex-col p-1"
        >
          {efforts.map(option => {
            const id = option.resolvedId ?? option.id;
            const isSelected = option === selection;
            return (
              <Hint
                key={option.id || 'default'}
                label={
                  levels.find(level => level.id === id)?.description ||
                  (option.id ? option.label : 'Use the provider default effort')
                }
                side="right"
              >
                <ListRow
                  selected={isSelected}
                  className={isSelected ? 'font-medium' : undefined}
                  title={option.label}
                  trailing={
                    <>
                      {option.resolvedId && <Badge size="xs">Default</Badge>}
                      {isSelected && (
                        <Check
                          aria-hidden="true"
                          className="size-3.5 text-foreground"
                        />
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
