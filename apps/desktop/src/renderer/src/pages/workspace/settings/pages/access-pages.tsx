import { FeatureGate } from '@/features/feature-visibility/feature-gate';
import { PermissionSettings } from '@/widgets/settings/permission-settings';
import { AutonomySettings } from '@/features/computer-autonomy/autonomy-settings';
import { RepositoryTrustSettings } from '@/widgets/settings/repository-trust-settings';
import { ProviderUsageGateSettings } from '@/widgets/settings/provider-usage-gate-settings';
import { ReadonlyIntegrationsSettings } from '@/widgets/settings/readonly-integrations-settings';
import { DefaultsSettings } from '@/widgets/settings';
import { desktopApi } from '../../model/use-sessions';
import type { SettingsPageInputs } from '@/pages/workspace/settings/settings-page-inputs';
import { chooseAutonomyFolder } from '@/features/computer-autonomy/use-computer-autonomy';

export function renderDefaultsPage({
  settingsComputerSelect,
  store,
  settingsHostId,
  settingsComputer,
  profilesFor,
  defaultFolders,
}: SettingsPageInputs) {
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

export function renderAutonomyPage({
  settingsComputerSelect,
  settingsHostId,
  computerAutonomy,
  settingsComputer,
  store,
  automations,
  setSettingsPage,
  sidebarProps,
}: SettingsPageInputs) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <AutonomySettings
        chooseDirectory={chooseAutonomyFolder}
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

export function renderPermissionsPage({
  settingsComputerSelect,
  settingsHostId,
  supportsAutonomy,
  selectedHostId,
  autonomy,
  store,
  settingsComputer,
  setSettingsPage,
  profilesFor,
}: SettingsPageInputs) {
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
