import { ManageComputers } from '@/features/manage-computers';
import type { useDefaultSessionFolders } from '@/features/default-session-folder';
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
import type { SettingsPage } from '@/widgets/settings';
import { desktopApi, type useSessions } from '../../use-sessions';
import { McpSettings } from '@/widgets/settings/mcp-settings';
import { SetupProfileSettings } from '@/widgets/settings/setup-profile-settings';
import { SetupFindings } from '@/widgets/settings/setup-findings';
import type { SettingsAuthorityReview } from '@/features/configuration/authority-review';
import type { useProviderProfiles } from '../../use-provider-profiles';
import type { Dispatch, SetStateAction, ReactElement } from 'react';
import type { Computer } from '@nesvo/contracts';

type ComputersPageProps = {
  authoritySettings: SettingsAuthorityReview | null;
  store: ReturnType<typeof useSessions>;
  defaultFolders: ReturnType<typeof useDefaultSessionFolders>;
  onBusyChange: (busy: boolean) => void;
};

export function ComputersPage({
  authoritySettings,
  store,
  defaultFolders,
  onBusyChange,
}: ComputersPageProps) {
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

type PhonePageProps = {
  authoritySettings: SettingsAuthorityReview | null;
};

export function PhonePage({ authoritySettings }: PhonePageProps) {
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

type DevicesPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
  authoritySettings: SettingsAuthorityReview | null;
};

export function DevicesPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  authoritySettings,
}: DevicesPageProps) {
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

type YourSetupPageProps = {
  settingsComputerSelect: ReactElement;
  settingsComputer: Computer | undefined;
  settingsHostId: string;
  editProfileRouting: boolean;
  store: ReturnType<typeof useSessions>;
  setupReviewDirectory: string | undefined;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
};

export function YourSetupPage({
  settingsComputerSelect,
  settingsComputer,
  settingsHostId,
  editProfileRouting,
  store,
  setupReviewDirectory,
  setSettingsPage,
}: YourSetupPageProps) {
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

type ChangeHistoryPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  select: (id: string, targetId?: string) => void;
};

export function ChangeHistoryPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  setSettingsPage,
  select,
}: ChangeHistoryPageProps) {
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

type InboxRulesPageProps = {
  settingsComputerSelect: ReactElement;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  setEditProfileRouting: Dispatch<SetStateAction<boolean>>;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
  store: ReturnType<typeof useSessions>;
  defaultFolders: ReturnType<typeof useDefaultSessionFolders>;
};

export function InboxRulesPage({
  settingsComputerSelect,
  setSettingsPage,
  setEditProfileRouting,
  settingsHostId,
  settingsComputer,
  store,
  defaultFolders,
}: InboxRulesPageProps) {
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

type LessonsPageProps = {
  settingsComputerSelect: ReactElement;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  select: (id: string, targetId?: string) => void;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
  store: ReturnType<typeof useSessions>;
};

export function LessonsPage({
  settingsComputerSelect,
  setSettingsPage,
  select,
  settingsHostId,
  settingsComputer,
  store,
}: LessonsPageProps) {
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

type McpPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
  profileCatalog: ReturnType<typeof useProviderProfiles>;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
};

export function McpPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  profileCatalog,
  setSettingsPage,
}: McpPageProps) {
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
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setSettingsPage('permissions')}
        >
          Read-only integrations
        </Button>
      )}
    </div>
  );
}
