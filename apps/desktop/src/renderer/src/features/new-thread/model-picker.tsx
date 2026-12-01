import { Text } from '@/shared/ui/text';
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  effortLabel,
  modelLabel,
  providers,
  ProviderGlyph,
  providerStatusLabel,
  type Provider,
  type ProviderStates,
} from '@/entities/session';
import { IconButton } from '@/shared/ui/icon-button';
import { Badge } from '@/shared/ui/badge';
import { Listbox } from '@/shared/ui/listbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { StatusDot } from '@/shared/ui/status-dot';
import { StatusMessage } from '@/shared/ui/status-message';
import { Hint } from '@/shared/ui/tooltip';
import { Chip } from '@/shared/ui/chip';
import { ReasoningColumn } from './reasoning-column';
import { providerModels, selectedOption } from './provider-options';
import { resolveProviderEffort } from './reasoning-effort';
import { Separator } from '@/shared/ui/separator';
import { PanelStrip } from '@/shared/ui/panel';
import { Spinner } from '@/shared/ui/spinner';

type Props = {
  provider: Provider;
  model: string;
  effort: string;
  statuses: ProviderStates;
  disabled?: boolean;
  lockedProvider?: boolean;
  claudeEffort?: boolean;
  showEffort?: boolean;
  triggerLabel?: string;
  pending?: boolean;
  compact?: boolean;
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onChange: (provider: Provider, model: string, effort: string) => void;
  onRefreshProvider: (provider: Provider) => void;
};

export function ModelPicker({
  provider,
  model,
  effort,
  statuses,
  disabled = false,
  lockedProvider = false,
  claudeEffort = false,
  showEffort = true,
  triggerLabel = 'Choose model',
  pending = false,
  compact = false,
  className,
  open: controlledOpen,
  onOpenChange,
  onChange,
  onRefreshProvider,
}: Props) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const setOpen = onOpenChange ?? setLocalOpen;
  const [activeId, setActiveId] = useState<string | null>(null);
  const state = statuses[provider];
  const models = providerModels(state.status);
  const selected = selectedOption(models, model);
  const labelOf = (id: string) =>
    selectedOption(models, id)?.label ?? modelLabel(id);
  const shownLabel = model ? labelOf(model) : 'No model';
  const chipLabel = effort
    ? `${shownLabel} · ${effortLabel(effort)}`
    : shownLabel;
  const previewModel = activeId === selected?.id ? model : (activeId ?? model);
  const choose = (id: string) => {
    const next = id === selected?.id && id !== 'default' ? model : id;
    onChange(
      provider,
      next,
      resolveProviderEffort(provider, state, next, effort),
    );
    setOpen(false);
  };
  const chooseEffort = (next: string) => {
    onChange(provider, previewModel, next);
    setOpen(false);
  };
  const selectProvider = (next: Provider) => {
    onChange(next, 'default', '');
    setActiveId(null);
  };
  return (
    <Popover
      open={open}
      onOpenChange={next => {
        setOpen(next);
        if (next) setActiveId(null);
      }}
    >
      <Hint
        label={`${provider} · ${chipLabel}${pending ? ' · next turn' : ''}`}
      >
        <PopoverTrigger asChild>
          <Chip
            disabled={disabled}
            aria-label={triggerLabel}
            icon={<ProviderGlyph provider={provider} />}
            size={compact ? 'sm' : 'md'}
            data-pending={pending || undefined}
            className={className}
          >
            <Text
              size={compact ? undefined : 'ui'}
              tone={compact ? undefined : 'default'}
              weight={compact ? undefined : 'semibold'}
            >
              {shownLabel}
            </Text>
            {effort && !compact && (
              <Text tone="muted" className="shrink-0">
                {effortLabel(effort)}
              </Text>
            )}
            {pending && <StatusDot tone="info" label="Applies next turn" />}
          </Chip>
        </PopoverTrigger>
      </Hint>
      <PopoverContent
        side="top"
        align="end"
        collisionPadding={12}
        aria-label="Model"
        surface="solid"
        size="lg"
        padding="none"
        scroll
        className="flex overflow-hidden"
      >
        {!lockedProvider && (
          <div className="shrink-0 p-1">
            <SegmentedControl
              label="Provider"
              size="md"
              iconOnly
              vertical
              value={provider}
              onChange={selectProvider}
              options={providers.map(item => ({
                value: item,
                label: item,
                title: providerStatusLabel(item, statuses[item]),
                icon: (
                  <span className="relative flex">
                    <ProviderGlyph provider={item} />
                    <StatusDot
                      tone={
                        statuses[item].status?.status === 'ready'
                          ? 'success'
                          : 'neutral'
                      }
                      className="absolute -top-1 -right-1"
                    />
                  </span>
                ),
              }))}
            />
          </div>
        )}
        {!lockedProvider && <Separator orientation="vertical" />}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Listbox
            key={provider}
            label="Models"
            searchable
            autoFocus
            searchPlaceholder="Search models…"
            emptyText="No matching models."
            options={models.map(option => ({
              value: option.id,
              label: option.label,
              keywords: [
                option.id,
                option.resolvedId,
                ...(option.aliases ?? []),
              ]
                .filter(Boolean)
                .join(' '),
              hint: [
                option.resolvedId ?? option.id,
                ...(option.aliases ?? []),
              ].find(id => id.startsWith('claude-')),
              icon: <ProviderGlyph provider={provider} />,
              trailing: option.resolvedId && <Badge size="xs">Default</Badge>,
            }))}
            value={selected?.id ?? null}
            onActiveChange={setActiveId}
            onSelect={choose}
            className="min-h-0 flex-1"
          />
          <PanelStrip
            edge="top"
            className="flex h-9 items-center justify-between gap-2 py-0 pr-1.5 pl-3"
          >
            <StatusMessage
              tone={state.error ? 'error' : 'info'}
              icon={false}
              className="min-w-0 truncate"
            >
              {state.error ||
                (!state.loading &&
                state.status?.status === 'ready' &&
                state.status.modelsCheckedAt === null
                  ? 'Model catalog unavailable'
                  : providerStatusLabel(provider, state))}
            </StatusMessage>
            <IconButton
              label={`Refresh ${provider} status`}
              size={24}
              disabled={state.loading}
              onClick={() => onRefreshProvider(provider)}
            >
              {state.loading ? <Spinner /> : <RefreshCw />}
            </IconButton>
          </PanelStrip>
        </div>
        {showEffort && <Separator orientation="vertical" />}
        {showEffort && (
          <ReasoningColumn
            provider={provider}
            claudeEffort={claudeEffort}
            state={state}
            model={previewModel}
            modelLabel={labelOf(previewModel)}
            selected={previewModel === model ? effort : ''}
            onChoose={chooseEffort}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
