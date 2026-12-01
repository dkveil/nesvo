import type {
  DesktopApi,
  ProviderUsageGateInput,
  ProviderUsageGateSettings,
  WorktreeProviderInput,
  WorktreeProviderReply,
} from '@nesvo/contracts';
import { ProviderUsageGateSettings as UsageGates } from '@/widgets/settings/provider-usage-gate-settings';
import { WorktreeProviderSettings } from '@/widgets/settings/worktree-provider-settings';
import type { ScenarioContext } from '../scenario';
import { usageGates, worktreeProviders } from './gate-fixtures';
import { pending, settingsApi } from './settings-api';
import { SettingsFrame } from './settings-frame';
import { settingsProfiles } from './settings-fixtures';

export type UsageAnswer = (
  input: ProviderUsageGateInput,
) => Promise<ProviderUsageGateSettings> | undefined;

type UsagePageProps = {
  context: ScenarioContext;
  ready?: boolean;
  data?: ProviderUsageGateSettings | null;
  answer?: UsageAnswer;
};

export const UsagePage = ({
  context,
  ready = true,
  data = usageGates(context),
  answer,
}: UsagePageProps) => {
  const gates: DesktopApi['providerUsageGates'] = input =>
    answer?.(input) ?? (data ? Promise.resolve(data) : pending());
  return (
    <SettingsFrame
      page="permissions"
      api={settingsApi({ providerUsageGates: gates })}
    >
      {() => (
        <UsageGates
          hostId="local"
          ready={ready}
          profiles={settingsProfiles}
          onEditProfile={() => undefined}
        />
      )}
    </SettingsFrame>
  );
};

export type ProviderAnswer = (
  input: WorktreeProviderInput,
) => Promise<WorktreeProviderReply> | undefined;

type ProvidersPageProps = {
  context: ScenarioContext;
  ready?: boolean;
  listing?: WorktreeProviderReply | null;
  answer?: ProviderAnswer;
};

export const ProvidersPage = ({
  context,
  ready = true,
  listing = worktreeProviders(context),
  answer,
}: ProvidersPageProps) => {
  const providers: DesktopApi['customWorktreeProviders'] = input =>
    answer?.(input) ??
    (input.action === 'read' && listing ? Promise.resolve(listing) : pending());
  return (
    <SettingsFrame
      page="worktree-recipes"
      api={settingsApi({ customWorktreeProviders: providers })}
    >
      {() => <WorktreeProviderSettings hostId="local" ready={ready} />}
    </SettingsFrame>
  );
};
