import { FeatureGate } from '@/features/feature-visibility/feature-gate';
import type { useDefaultSessionFolders } from '@/features/default-session-folder';
import { PermissionSettings } from '@/widgets/settings/permission-settings';
import { AutonomySettings } from '@/features/computer-autonomy/autonomy-settings';
import type { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { RepositoryTrustSettings } from '@/widgets/settings/repository-trust-settings';
import { ProviderUsageGateSettings } from '@/widgets/settings/provider-usage-gate-settings';
import { ReadonlyIntegrationsSettings } from '@/widgets/settings/readonly-integrations-settings';
import type { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import type { SessionSidebar } from '@/widgets/session-sidebar';
import { DefaultsSettings, type SettingsPage } from '@/widgets/settings';
import { desktopApi, type useSessions } from '../../use-sessions';
import type { useScheduledJobs } from '../../use-scheduled-jobs';
import type {
  Dispatch,
  SetStateAction,
  ReactElement,
  ComponentProps,
} from 'react';
import type { Computer } from '@nesvo/contracts';

type DefaultsPageProps = {
  settingsComputerSelect: ReactElement;
  store: ReturnType<typeof useSessions>;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
  profilesFor: (hostId: string) => {
    provider: 'Claude Code' | 'Codex';
    label: string;
    configDirectory: string;
    id: string;
  }[];
  defaultFolders: ReturnType<typeof useDefaultSessionFolders>;
};

export function DefaultsPage({
  settingsComputerSelect,
  store,
  settingsHostId,
  settingsComputer,
  profilesFor,
  defaultFolders,
}: DefaultsPageProps) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <DefaultsSettings
        providerStates={store.providerStates(settingsHostId)}
        computerName={settingsComputer?.name ?? 'Local'}
        hostId={settingsHostId}
        profiles={profilesFor(settingsHostId)}
        connected={store.hostReady(settingsHostId)}
        api={desktopApi(settingsHostId)}
        defaultFolder={defaultFolders.folders[settingsHostId] ?? null}
        defaultFolderSupported={defaultFolders.supported(settingsHostId)}
        onSaveDefaultFolder={directory =>
          defaultFolders.save(settingsHostId, directory)
        }
      />
    </div>
  );
}

type AutonomyPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  computerAutonomy: ReturnType<typeof useComputerAutonomy>;
  settingsComputer: Computer | undefined;
  store: ReturnType<typeof useSessions>;
  automations: ReturnType<typeof useScheduledJobs>;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  sidebarProps: Pick<ComponentProps<typeof SessionSidebar>, 'onInbox'>;
};

export function AutonomyPage({
  settingsComputerSelect,
  settingsHostId,
  computerAutonomy,
  settingsComputer,
  store,
  automations,
  setSettingsPage,
  sidebarProps,
}: AutonomyPageProps) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <AutonomySettings
        key={settingsHostId}
        view={computerAutonomy.view(settingsHostId)}
        loading={computerAutonomy.supported(settingsHostId)}
        local={settingsHostId === 'local'}
        computerName={settingsComputer?.name ?? 'Local'}
        sessions={store.sessions
          .filter(
            session => session.hostId === settingsHostId && !session.archivedAt,
          )
          .map(session => ({ id: session.id, label: session.title }))}
        automations={automations.jobs
          .filter(job => job.hostId === settingsHostId)
          .map(job => ({ id: job.id, label: job.name }))}
        onExecute={input => computerAutonomy.execute(settingsHostId, input)}
        onHistory={() => {
          setSettingsPage(null);
          sidebarProps.onInbox();
        }}
      />
    </div>
  );
}

type PermissionsPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  supportsAutonomy: (hostId: string) => boolean;
  selectedHostId: string;
  autonomy: ReturnType<typeof useClaudeAutonomy>;
  store: ReturnType<typeof useSessions>;
  settingsComputer: Computer | undefined;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  profilesFor: (hostId: string) => {
    provider: 'Claude Code' | 'Codex';
    label: string;
    configDirectory: string;
    id: string;
  }[];
};

export function PermissionsPage({
  settingsComputerSelect,
  settingsHostId,
  supportsAutonomy,
  selectedHostId,
  autonomy,
  store,
  settingsComputer,
  setSettingsPage,
  profilesFor,
}: PermissionsPageProps) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <PermissionSettings
        key={settingsHostId}
        hostId={settingsHostId}
        ready={supportsAutonomy(settingsHostId)}
        onChange={() => {
          if (selectedHostId === settingsHostId)
            void autonomy.execute({ action: 'read' }).catch(() => undefined);
        }}
      />
      <FeatureGate area="mcp-integrations">
        <RepositoryTrustSettings
          key={'trust:' + settingsHostId}
          hostId={settingsHostId}
          ready={
            store.hostReady(settingsHostId) &&
            !!settingsComputer?.capabilities.includes('repository-trust-rules')
          }
        />
      </FeatureGate>
      <FeatureGate area="costs">
        <ProviderUsageGateSettings
          key={'usage:' + settingsHostId}
          hostId={settingsHostId}
          onEditProfile={() => setSettingsPage('your-setup')}
          ready={
            store.hostReady(settingsHostId) &&
            !!settingsComputer?.capabilities.includes('provider-usage-gates')
          }
          profiles={profilesFor(settingsHostId)}
        />
      </FeatureGate>
      <FeatureGate area="mcp-integrations">
        <ReadonlyIntegrationsSettings
          key={'integrations:' + settingsHostId}
          hostId={settingsHostId}
          ready={
            store.hostReady(settingsHostId) &&
            !!settingsComputer?.capabilities.includes(
              'readonly-integration-grants',
            )
          }
          sessions={store.sessions.filter(
            session => session.hostId === settingsHostId,
          )}
        />
      </FeatureGate>
    </div>
  );
}
