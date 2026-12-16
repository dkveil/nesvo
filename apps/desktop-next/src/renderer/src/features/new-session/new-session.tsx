import { useState } from 'react';
import {
  DEFAULT_SESSION_MODE,
  PROVIDER_LABELS,
  modeDescription,
  modeLabel,
  type CreateSessionParams,
  type ProviderId,
} from '@nesvo/contracts-next';
import { Composer } from '@/features/conversation/composer';
import { ModeControls, ModeNotices } from '@/features/modes/mode-controls';
import { useModeSelection } from '@/features/modes/use-mode-selection';
import { errorMessage } from '@/features/workspace/use-workspace';
import { Heading } from '@/shared/ui/heading';
import { HelperText } from '@/shared/ui/helper-text';
import { StatusMessage } from '@/shared/ui/status-message';
import { TopBar } from '@/shared/ui/top-bar';
import { PROVIDER_DEFAULT_EFFORT, SessionSetup } from './session-setup';
import { useProviders } from './use-providers';

const COMPOSER_COLUMN = { maxWidth: 'var(--conversation-max-width)' };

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
    <section aria-label="New session" className="flex h-full min-w-0 flex-col">
      <TopBar controlsInset />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-5 pb-16">
        <div className="w-full space-y-5" style={COMPOSER_COLUMN}>
          <header className="text-center">
            <Heading as="h1" level="page">
              What should we build?
            </Heading>
          </header>
          <div className="space-y-2">
            <ModeNotices selection={selection} />
            <Composer
              value={text}
              onChange={setText}
              onSend={submit}
              canSend={canSend && Boolean(text.trim())}
              onCycleMode={selection.cycle}
              toolbar={
                <ModeControls provider={provider} selection={selection} />
              }
            />
            <SessionSetup
              provider={provider}
              onProviderChange={setProvider}
              models={models}
              model={model}
              onModelChange={setModel}
              isLoading={!statuses}
              selectedModel={selectedModel}
              effort={effort}
              onEffortChange={setEffort}
              folder={folder}
              onFolderChange={setFolder}
            />
            {unavailable ? (
              <StatusMessage role="status" tone="warning" className="px-2">
                {unavailable}
              </StatusMessage>
            ) : null}
            {error ? (
              <StatusMessage tone="error" className="px-2">
                {error}
              </StatusMessage>
            ) : null}
            <HelperText aria-label="Mode description" className="px-2">
              {modeLabel(provider, selection.mode)}:{' '}
              {modeDescription(provider, selection.mode)}
            </HelperText>
          </div>
        </div>
      </div>
    </section>
  );
}
