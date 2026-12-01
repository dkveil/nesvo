import { HelperText } from '@/shared/ui/helper-text';
import { providerOptions } from '@/entities/session/provider-labels';
import { useState } from 'react';
import {
  providerSchema,
  type DesktopApi,
  type ProviderProfile,
} from '@nesvo/contracts';
import { DefaultFolderField } from '@/features/default-session-folder';
import { ProfileSelect } from '@/features/provider-profiles/profile-select';
import { useProfileStatus } from '@/features/provider-profiles/use-profile-status';
import {
  modeLabel,
  providerModes,
  type ProviderStates,
} from '@/entities/session';
import {
  defaultProfileKey,
  readNewSessionDefaults,
  saveNewSessionDefaults,
  type NewSessionDefaults,
} from '@/features/new-thread/new-session-defaults';
import {
  providerModels,
  selectedOption,
  type ProviderOption,
} from '@/features/new-thread/provider-options';
import { SelectField } from '@/shared/ui/select-field';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { WorktreeDefaultRow } from '@/features/new-thread/worktree-default-row';

type Props = {
  providerStates: ProviderStates;
  computerName: string;
  hostId: string;
  profiles: ProviderProfile[];
  connected: boolean;
  api: DesktopApi;
  defaultFolder: string | null;
  defaultFolderSupported: boolean;
  onSaveDefaultFolder: (directory: string | null) => Promise<string | null>;
};

const LAST_USED = 'last-used';

function DefaultSelect({
  id,
  label,
  value,
  options,
  disabled = false,
  onChange,
}: {
  id: string;
  label: string;
  value: string | null;
  options: ProviderOption[];
  disabled?: boolean;
  onChange: (value: string | null) => void;
}) {
  const selected = value ? selectedOption(options, value) : undefined;
  const selection = selected?.resolvedId ? value : (selected?.id ?? value);
  return (
    <SelectField
      value={selection ?? LAST_USED}
      disabled={disabled}
      onValueChange={next => onChange(next === LAST_USED ? null : next)}
      id={id}
      aria-label={label}
      size="md"
      align="end"
      className="w-52"
      valueLabel={
        selected?.resolvedId && selected.id !== value
          ? selected.label
          : undefined
      }
      fullWidth={false}
      options={[
        { value: LAST_USED, label: 'Last used' },
        ...options.map(option => ({
          value: option.id,
          label: option.label,
          description: option.resolvedId ? 'Default' : undefined,
        })),
      ]}
    />
  );
}

function withStored(options: ProviderOption[], stored: string | null) {
  if (!stored || selectedOption(options, stored)) return options;
  return [...options, { id: stored, label: `${stored} (not reported)` }];
}

export function DefaultsSettings({
  providerStates,
  computerName,
  hostId,
  profiles,
  connected,
  api,
  defaultFolder,
  defaultFolderSupported,
  onSaveDefaultFolder,
}: Props) {
  const [defaults, setDefaults] = useState(readNewSessionDefaults);
  const update = (patch: Partial<NewSessionDefaults>) => {
    setDefaults(previous => {
      const next = { ...previous, ...patch };
      saveNewSessionDefaults(next);
      return next;
    });
  };
  const provider = defaults.provider;
  const profileKey = provider ? defaultProfileKey(hostId, provider) : '';
  const profileId = profileKey ? defaults.profileIds[profileKey] : undefined;
  const profile = useProfileStatus(
    api,
    hostId,
    provider ?? 'Claude Code',
    profileId,
    connected,
  );
  const status = provider
    ? profileId
      ? profile.state.status
      : providerStates[provider].status
    : null;
  const models = withStored(providerModels(status), defaults.model);
  const modes = provider
    ? withStored(
        providerModes(provider, status).map(mode => ({
          id: mode,
          label: modeLabel(provider, mode),
        })),
        defaults.mode,
      )
    : [];
  const providerHint = provider
    ? status
      ? `Models and modes reported by ${computerName}.`
      : `${provider} has not reported its models on ${computerName} yet.`
    : 'Choose a provider to set its model and permission mode.';
  return (
    <div className="space-y-8">
      <SettingsSection title="New sessions">
        <SettingsRow
          title="Provider"
          htmlFor="defaults-provider"
          description={providerHint}
        >
          <SelectField
            id="defaults-provider"
            aria-label="Default provider"
            size="md"
            className="w-52"
            align="end"
            value={provider ?? LAST_USED}
            options={[
              { value: LAST_USED, label: 'Last used' },
              ...providerOptions(),
            ]}
            onValueChange={next =>
              update({
                provider:
                  next === LAST_USED ? null : providerSchema.parse(next),
                model: null,
                mode: null,
              })
            }
          />
        </SettingsRow>
        <SettingsRow
          title="Provider account"
          htmlFor="defaults-profile"
          description={`Applies to new sessions on ${computerName}.`}
        >
          <ProfileSelect
            id="defaults-profile"
            profiles={profiles}
            provider={provider}
            value={profileId}
            className="w-52"
            fullWidth={false}
            onChange={id =>
              update({
                profileIds: {
                  ...defaults.profileIds,
                  [profileKey]: id ?? null,
                },
              })
            }
          />
        </SettingsRow>
        <SettingsRow
          title="Model"
          htmlFor="defaults-model"
          description="Falls back to the provider default when unavailable."
        >
          <DefaultSelect
            id="defaults-model"
            label="Default model"
            value={defaults.model}
            options={models}
            disabled={!provider}
            onChange={model => update({ model })}
          />
        </SettingsRow>
        <SettingsRow
          title="Permission mode"
          htmlFor="defaults-mode"
          description="Only modes this provider supports are offered."
        >
          <DefaultSelect
            id="defaults-mode"
            label="Default permission mode"
            value={defaults.mode}
            options={modes}
            disabled={!provider}
            onChange={mode =>
              update({ mode: mode as NewSessionDefaults['mode'] })
            }
          />
        </SettingsRow>
        <DefaultFolderField
          key={hostId + ':' + (defaultFolder ?? defaults.directory)}
          id="defaults-directory"
          label="Folder"
          computerName={computerName}
          value={
            defaultFolderSupported ? defaultFolder : defaults.directory || null
          }
          supported={defaultFolderSupported || connected}
          chooseDirectory={hostId === 'local' ? api.chooseDirectory : undefined}
          onSave={
            defaultFolderSupported
              ? onSaveDefaultFolder
              : async directory => {
                  update({ directory: directory ?? '' });
                  return directory;
                }
          }
        />
        <WorktreeDefaultRow
          id="defaults-worktree"
          checked={defaults.worktree}
          onChange={worktree => update({ worktree })}
        />
      </SettingsSection>
      <HelperText>
        Defaults prefill new sessions unless a session group overrides them.
      </HelperText>
    </div>
  );
}
