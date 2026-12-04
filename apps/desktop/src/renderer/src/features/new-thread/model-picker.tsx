import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { Text } from '@/shared/ui/text';
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  effortLabel,
  modelLabel,
  providers,
  providerCommands,
  ProviderGlyph,
  providerStatusLabel,
  type Provider,
  type ProviderStates,
} from '@/entities/session';
import { IconButton } from '@/shared/ui/icon-button';
import { Badge } from '@/shared/ui/badge';
import { Listbox } from '@/shared/ui/listbox';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { StatusDot } from '@/shared/ui/status-dot';
import { StatusMessage } from '@/shared/ui/status-message';
import { Chip } from '@/shared/ui/chip';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { ReasoningColumn } from './reasoning-column';
import { providerModels, selectedOption } from './provider-options';
import { resolveProviderEffort } from './reasoning-effort';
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
  onOpenProviderSettings?: () => void;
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
  onOpenProviderSettings,
}: Props) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const setOpen = onOpenChange ?? setLocalOpen;
  const [activeId, setActiveId] = useState<string | null>(null);
  const state = statuses[provider];
  const detail = state.error || state.status?.detail;
  const reportedStatus = state.status?.status;
  const status =
    provider === 'Codex' &&
    reportedStatus !== 'ready' &&
    /^codex exited with code 1:\s*not logged in[.!]?$/i.test(
      detail?.trim() ?? '',
    )
      ? 'unauthenticated'
      : reportedStatus;
  const models =
    status === 'ready' && state.status?.models.length
      ? providerModels(state.status)
      : [];
  const setup = status === 'missing' || status === 'unauthenticated';
  const [detailOpen, setDetailOpen] = useState(false);
  const title = state.loading
    ? `Checking ${provider}...`
    : status === 'missing'
      ? `${provider} is not installed`
      : status === 'unauthenticated'
        ? `${provider} is not signed in`
        : `${provider} models unavailable`;
  const docs =
    provider === 'Codex'
      ? 'https://developers.openai.com/codex/cli'
      : 'https://code.claude.com/docs/en/setup';
  const selected = selectedOption(models, model);
  const labelOf = (id: string) =>
    selectedOption(models, id)?.label ?? modelLabel(id);
  const shownLabel = setup
    ? `Set up ${provider}`
    : model && models.length
      ? labelOf(model)
      : state.loading
        ? 'Checking models...'
        : 'Models unavailable';
  const chipLabel =
    models.length && effort
      ? `${shownLabel}, ${effortLabel(effort)} effort`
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
    setDetailOpen(false);
  };
  return (
    <ChipPicker
      label="Model"
      open={open}
      onOpenChange={next => {
        setOpen(next);
        if (next) setActiveId(null);
        setDetailOpen(false);
      }}
      size="lg"
      hint={`${provider}: ${chipLabel}${pending ? ', from the next turn' : ''}`}
      trigger={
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
          {models.length > 0 && effort && !compact && (
            <Text tone="muted" className="shrink-0">
              {effortLabel(effort)}
            </Text>
          )}
          {pending && <StatusDot tone="info" label="Applies next turn" />}
        </Chip>
      }
      start={
        !lockedProvider && (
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
        )
      }
      footer={
        models.length > 0 && (
          <>
            <StatusMessage
              tone="info"
              icon={false}
              className="min-w-0 truncate"
            >
              {!state.loading &&
              state.status?.status === 'ready' &&
              state.status.modelsCheckedAt === null
                ? 'Model catalog unavailable'
                : providerStatusLabel(provider, state)}
            </StatusMessage>
            <IconButton
              label={`Refresh ${provider} status`}
              size={24}
              disabled={state.loading}
              onClick={() => onRefreshProvider(provider)}
            >
              {state.loading ? <Spinner /> : <RefreshCw />}
            </IconButton>
          </>
        )
      }
      end={
        showEffort &&
        models.length > 0 && (
          <ReasoningColumn
            provider={provider}
            claudeEffort={claudeEffort}
            state={state}
            model={previewModel}
            modelLabel={labelOf(previewModel)}
            selected={previewModel === model ? effort : ''}
            onChoose={chooseEffort}
          />
        )
      }
      className="p-0"
    >
      {models.length > 0 ? (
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
            keywords: [option.id, option.resolvedId, ...(option.aliases ?? [])]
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
      ) : (
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
          <Text weight="semibold">{title}</Text>
          {setup && (
            <CodeBlock
              code={
                providerCommands[provider][
                  status === 'missing' ? 'install' : 'signIn'
                ]
              }
              label={
                status === 'missing'
                  ? 'Install on this computer'
                  : 'Sign in on this computer'
              }
              wrap
            />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={state.loading}
              onClick={() => onRefreshProvider(provider)}
            >
              Check again
            </Button>
            <Button
              size="xs"
              variant="link"
              onClick={() => void window.nesvo.openExternal(docs)}
            >
              Documentation
            </Button>
            {onOpenProviderSettings && (
              <Button
                size="xs"
                variant="link"
                onClick={() => {
                  setOpen(false);
                  onOpenProviderSettings();
                }}
              >
                Provider settings
              </Button>
            )}
            {detail && (
              <Button
                size="xs"
                variant="ghost"
                aria-expanded={detailOpen}
                onClick={() => setDetailOpen(open => !open)}
              >
                {detailOpen ? 'Hide details' : 'Show details'}
              </Button>
            )}
          </div>
          {detailOpen && detail && (
            <CodeBlock code={detail} wrap copyable={false} />
          )}
        </div>
      )}
    </ChipPicker>
  );
}
