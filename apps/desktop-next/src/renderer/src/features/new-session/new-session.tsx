import { useId, useState } from 'react';
import {
  DEFAULT_SESSION_MODE,
  PROVIDER_LABELS,
  modeDescription,
  modeLabel,
  type CreateSessionParams,
  type ModelOption,
  type ProviderId,
} from '@nesvo/contracts-next';
import { errorMessage } from '@/features/workspace/use-workspace';
import { Composer } from '@/features/conversation/composer';
import { ModeControls, ModeNotices } from '@/features/modes/mode-controls';
import { useModeSelection } from '@/features/modes/use-mode-selection';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { useProviders } from './use-providers';

const PROVIDER_DEFAULT_EFFORT = 'provider-default';

const modelLabel = (model: ModelOption) =>
  model.isDefault ? `${model.label} (default)` : model.label;

export function NewSession({
  onCreate,
}: {
  onCreate: (params: CreateSessionParams) => Promise<unknown>;
}) {
  const [provider, setProvider] = useState<ProviderId>('claude');
  const [modelChoice, setModel] = useState<string | null>(null);
  const [effortChoice, setEffortChoice] = useState<{
    model: string;
    effort: string;
  } | null>(null);
  const [folder, setFolder] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { statuses, status, catalog } = useProviders(provider);
  const ids = {
    provider: useId(),
    model: useId(),
    effort: useId(),
    folder: useId(),
  };
  const models = catalog?.status === 'ready' ? catalog.catalog.models : [];
  const selection = useModeSelection({
    initial: DEFAULT_SESSION_MODE,
    offered:
      catalog?.status === 'ready'
        ? catalog.catalog.modes
        : [DEFAULT_SESSION_MODE],
    isFullAccessGranted: false,
  });
  const defaultModel =
    catalog?.status === 'ready'
      ? models.find(entry => entry.id === catalog.catalog.defaultModel)
      : undefined;
  const selectedModel =
    models.find(entry => entry.id === modelChoice) ?? defaultModel ?? null;
  const model = selectedModel?.id ?? null;
  const effort =
    effortChoice && effortChoice.model === model
      ? effortChoice.effort
      : (selectedModel?.defaultEffort ?? PROVIDER_DEFAULT_EFFORT);
  const setEffort = (value: string) => {
    if (model) setEffortChoice({ model, effort: value });
  };

  const unavailable =
    status && status.state !== 'ready'
      ? (status.detail ?? `${PROVIDER_LABELS[provider]} is not available.`)
      : catalog?.status === 'error'
        ? catalog.message
        : null;
  const canSend = Boolean(selectedModel) && !unavailable && !busy;

  const submit = async () => {
    if (!selectedModel) return;
    setBusy(true);
    setError(null);
    try {
      await onCreate({
        provider,
        model: selectedModel.id,
        effort: effort === PROVIDER_DEFAULT_EFFORT ? null : effort,
        folder,
        text,
        mode: selection.mode,
        confirmFullAccess: selection.confirmFullAccess,
      });
      selection.sent();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="New session"
      className="flex h-full flex-col items-center justify-center p-8"
    >
      <div className="w-full max-w-xl space-y-4">
        <h1 className="text-lg font-semibold">New session</h1>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label htmlFor={ids.provider}>Provider</Label>
            <Select
              value={provider}
              onValueChange={value => setProvider(value as ProviderId)}
            >
              <SelectTrigger id={ids.provider} aria-label="Provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(['claude', 'codex'] as const).map(id => (
                  <SelectItem key={id} value={id}>
                    {PROVIDER_LABELS[id]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor={ids.model}>Model</Label>
            <Select
              value={model ?? undefined}
              onValueChange={setModel}
              disabled={!models.length}
            >
              <SelectTrigger id={ids.model} aria-label="Model">
                <SelectValue
                  placeholder={statuses ? 'No models' : 'Loading…'}
                />
              </SelectTrigger>
              <SelectContent>
                {models.map(entry => (
                  <SelectItem key={entry.id} value={entry.id}>
                    {modelLabel(entry)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor={ids.effort}>Effort</Label>
            <Select
              value={effort}
              onValueChange={setEffort}
              disabled={!selectedModel?.efforts.length}
            >
              <SelectTrigger id={ids.effort} aria-label="Effort">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {selectedModel?.defaultEffort ? null : (
                  <SelectItem value={PROVIDER_DEFAULT_EFFORT}>
                    Provider default
                  </SelectItem>
                )}
                {selectedModel?.efforts.map(entry => (
                  <SelectItem key={entry.id} value={entry.id}>
                    {entry.id === selectedModel.defaultEffort
                      ? `${entry.label} (default)`
                      : entry.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor={ids.folder}>Folder</Label>
          <Input
            id={ids.folder}
            value={folder}
            onChange={event => setFolder(event.target.value)}
            placeholder="/absolute/path/to/project"
            spellCheck={false}
          />
        </div>
        {unavailable ? (
          <p role="status" className="text-sm text-error-foreground">
            {unavailable}
          </p>
        ) : null}
        <div>
          <ModeNotices selection={selection} />
          <Composer
            value={text}
            onChange={setText}
            onSend={submit}
            canSend={canSend && Boolean(text.trim())}
            onCycleMode={selection.cycle}
            toolbar={<ModeControls provider={provider} selection={selection} />}
          />
        </div>
        {error ? (
          <p role="alert" className="text-sm text-error-foreground">
            {error}
          </p>
        ) : null}
        <p
          aria-label="Mode description"
          className="text-xs text-muted-foreground"
        >
          {modeLabel(provider, selection.mode)}:{' '}
          {modeDescription(provider, selection.mode)}
        </p>
      </div>
    </section>
  );
}
