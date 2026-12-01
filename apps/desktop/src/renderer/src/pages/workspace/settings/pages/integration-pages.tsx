import { SettingsRow, SettingsRows } from '@/shared/ui/settings-section';
import { ManageComputers } from '@/features/manage-computers';
import { MobileAccess } from '@/features/mobile-access';
import { hostKey } from '@/shared/lib/host-key';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/status-message';
import { LessonsSettings } from '@/widgets/lessons-settings';
import { InboxRulesSettings } from '@/widgets/inbox-rules-settings';
import { DevicesSettings } from '@/widgets/settings/devices-settings';
import {
  ConfigurationDevicesSettings,
  ConfigurationHistorySettings,
} from '@/widgets/settings/configuration-settings';
import { desktopApi } from '../../model/use-sessions';
import { McpSettings } from '@/widgets/settings/mcp-settings';
import { SetupProfileSettings } from '@/widgets/settings/setup-profile-settings';
import { SetupFindings } from '@/widgets/settings/setup-findings';
import type { SettingsPageInputs } from '@/pages/workspace/settings/settings-page-inputs';

export function renderComputersPage({
  authoritySettings,
  store,
  defaultFolders,
  onBusyChange,
}: SettingsPageInputs) {
  return (
    <ManageComputers
      key={
        authoritySettings?.kind === 'computers'
          ? authoritySettings.review.id
          : 'computers'
      }
      review={
        authoritySettings?.kind === 'computers' ? authoritySettings : undefined
      }
      computers={store.computers}
      defaultFolders={defaultFolders}
      api={desktopApi()}
      onBusyChange={onBusyChange}
    />
  );
}

export function renderPhonePage({ authoritySettings }: SettingsPageInputs) {
  return (
    <MobileAccess
      key={
        authoritySettings?.kind === 'phone-access'
          ? authoritySettings.review.id
          : 'phone'
      }
      review={
        authoritySettings?.kind === 'phone-access'
          ? authoritySettings
          : undefined
      }
      api={desktopApi()}
    />
  );
}

export function renderDevicesPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  authoritySettings,
}: SettingsPageInputs) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <ConfigurationDevicesSettings
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}:${authoritySettings?.review.id ?? ''}`}
        computer={settingsComputer}
        review={
          authoritySettings?.kind === 'devices' &&
          authoritySettings.hostId === settingsHostId
            ? authoritySettings
            : undefined
        }
      />
      <DevicesSettings
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
        api={desktopApi(settingsHostId)}
      />
    </div>
  );
}

export function renderYourSetupPage({
  settingsComputerSelect,
  settingsComputer,
  settingsHostId,
  editProfileRouting,
  store,
  setupReviewDirectory,
  setSettingsPage,
}: SettingsPageInputs) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      {settingsComputer?.status === 'connected' &&
      !settingsComputer.capabilities.includes('setup-profile-v1') &&
      !settingsComputer.capabilities.includes('setup-detection-v1') ? (
        <StatusMessage>Update this Nesvo host to use Your setup.</StatusMessage>
      ) : (
        <>
          <SetupProfileSettings
            key={`profile:${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
            computer={settingsComputer}
            initialEdit={editProfileRouting}
          />
          <SetupFindings
            key={`detection:${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
            computer={settingsComputer}
            statuses={store.providerStates(settingsHostId)}
            directory={setupReviewDirectory}
            openImport={() => setSettingsPage('import')}
          />
        </>
      )}
    </div>
  );
}

export function renderChangeHistoryPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  setSettingsPage,
  select,
}: SettingsPageInputs) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <ConfigurationHistorySettings
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
        openSession={id => {
          setSettingsPage(null);
          select(hostKey(id, settingsHostId));
        }}
      />
    </div>
  );
}

export function renderInboxRulesPage({
  settingsComputerSelect,
  setSettingsPage,
  setEditProfileRouting,
  settingsHostId,
  settingsComputer,
  store,
  defaultFolders,
}: SettingsPageInputs) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <InboxRulesSettings
        onViewProfile={() => setSettingsPage('your-setup')}
        onEditProfile={() => {
          setEditProfileRouting(true);
          setSettingsPage('your-setup');
        }}
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
        statuses={store.providerStates(settingsHostId)}
        onRefreshProvider={provider =>
          void store.refreshProvider(provider, settingsHostId)
        }
        defaultFolder={defaultFolders.folders[settingsHostId] ?? null}
        api={desktopApi(settingsHostId)}
      />
    </div>
  );
}

export function renderLessonsPage({
  settingsComputerSelect,
  setSettingsPage,
  select,
  settingsHostId,
  settingsComputer,
  store,
}: SettingsPageInputs) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <LessonsSettings
        onSession={session => {
          setSettingsPage(null);
          select(session);
        }}
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
        statuses={store.providerStates(settingsHostId)}
        onRefreshProvider={provider =>
          void store.refreshProvider(provider, settingsHostId)
        }
        api={desktopApi(settingsHostId)}
      />
    </div>
  );
}

export function renderMcpPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  profileCatalog,
  setSettingsPage,
}: SettingsPageInputs) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <McpSettings
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
        profiles={profileCatalog.catalogs[settingsHostId]?.profiles}
      />
      {settingsComputer?.capabilities.includes(
        'readonly-integration-grants',
      ) && (
        <SettingsRows>
          <SettingsRow
            title="Read-only integrations"
            description="Read-only MCP grants are managed in Permissions."
          >
            <Button
              type="button"
              variant="outline"
              aria-label="Read-only integrations"
              onClick={() => setSettingsPage('permissions')}
            >
              Open in Permissions
            </Button>
          </SettingsRow>
        </SettingsRows>
      )}
    </div>
  );
}
