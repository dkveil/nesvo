import { Text } from '@/shared/ui/text';
import { useEffect, useState } from 'react';
import {
  inboxRulePresets,
  type Computer,
  type DesktopApi,
  type InboxRulePreset,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { Switch } from '@/shared/ui/switch';

type Props = {
  api: Pick<
    DesktopApi,
    'saveInboxRule' | 'listInboxRules' | 'setInboxRuleEnabled'
  >;
  computer: Computer | undefined;
};

type PresetState = { on: boolean; busy: boolean; error: string };

const presetName = (preset: InboxRulePreset) =>
  /name: ([a-z0-9-]+)/.exec(preset.text)?.[1] ?? preset.id;

export function InboxStep({ api, computer }: Props) {
  const hostId = computer?.id ?? 'local';
  const supported =
    computer?.status === 'connected' &&
    computer.capabilities.includes('inbox-rules');
  const [states, setStates] = useState<Record<string, PresetState> | null>(
    null,
  );
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    if (!supported) return;
    let active = true;
    void api.listInboxRules({}, hostId).then(
      catalog => {
        if (!active) return;
        const enabled = new Set(
          catalog.rules
            .filter(rule => rule.scope === 'global' && rule.rule?.enabled)
            .map(rule => rule.name),
        );
        setLoadError('');
        setStates(
          Object.fromEntries(
            inboxRulePresets.map(preset => [
              preset.id,
              { on: enabled.has(presetName(preset)), busy: false, error: '' },
            ]),
          ),
        );
      },
      failure => {
        if (active) setLoadError(errorDetail(failure));
      },
    );
    return () => {
      active = false;
    };
  }, [api, hostId, supported]);
  const toggle = async (preset: InboxRulePreset, on: boolean) => {
    setStates(previous => ({
      ...previous,
      [preset.id]: { on, busy: true, error: '' },
    }));
    try {
      const catalog = await api.listInboxRules({}, hostId);
      const existing = catalog.rules.find(
        rule => rule.scope === 'global' && rule.name === presetName(preset),
      );
      if (existing)
        await api.setInboxRuleEnabled(
          {
            scope: 'global',
            name: existing.name,
            expectedHash: existing.contentHash,
            enabled: on,
          },
          hostId,
        );
      else if (on)
        await api.saveInboxRule(
          { scope: 'global', text: preset.text, expectedHash: null },
          hostId,
        );
      setStates(previous => ({
        ...previous,
        [preset.id]: { on, busy: false, error: '' },
      }));
    } catch (failure) {
      setStates(previous => ({
        ...previous,
        [preset.id]: { on: !on, busy: false, error: errorDetail(failure) },
      }));
    }
  };
  if (!supported)
    return (
      <StatusMessage variant="notice" tone="warning">
        Connect a computer with a current Nesvo host to choose Inbox rules.
      </StatusMessage>
    );
  if (loadError)
    return (
      <StatusMessage variant="notice" tone="error">
        {loadError}
      </StatusMessage>
    );
  if (!states)
    return (
      <StatusMessage variant="notice" tone="loading">
        Loading Inbox rules…
      </StatusMessage>
    );
  return (
    <div className="space-y-3">
      <SettingsSection title="Inbox rules">
        {inboxRulePresets.map(preset => {
          const state = states[preset.id];
          return (
            <SettingsRow
              key={preset.id}
              title={preset.label}
              description={
                state?.error ? (
                  <StatusMessage tone="error">{state.error}</StatusMessage>
                ) : state?.on ? (
                  'Enabled for this computer.'
                ) : undefined
              }
            >
              <Switch
                aria-label={preset.label}
                data-preset={preset.id}
                checked={!!state?.on}
                disabled={!!state?.busy}
                onCheckedChange={on => void toggle(preset, on)}
              />
            </SettingsRow>
          );
        })}
      </SettingsSection>
      <Text as="p" size="2xs" tone="subtle" className="px-3">
        Edit these rules any time in Settings › Inbox rules.
      </Text>
    </div>
  );
}
