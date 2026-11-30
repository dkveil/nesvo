import {
  AboutSettings,
  AppearanceSettings,
  DataSettings,
  GeneralSettings,
  KeyboardShortcutsSettings,
  NotificationsSettings,
  SharingSettings,
} from '@/widgets/settings';
import { desktopApi } from '../../model/use-sessions';
import type { SettingsPageInputs } from '@/pages/workspace/settings/settings-page-inputs';

export function renderGeneralPage({
  connection,
  selectedComputer,
  selectedHostId,
  store,
}: SettingsPageInputs) {
  return (
    <GeneralSettings
      connection={connection}
      computer={selectedComputer}
      hostId={selectedHostId}
      providerStates={store.providerStates(selectedHostId)}
      onRefreshConnection={() => void store.refresh(selectedHostId)}
      onRefreshProvider={provider =>
        void store.refreshProvider(provider, selectedHostId)
      }
    />
  );
}

export function renderAppearancePage() {
  return <AppearanceSettings api={desktopApi()} />;
}

export function renderShortcutsPage() {
  return <KeyboardShortcutsSettings />;
}

export function renderNotificationsPage() {
  return <NotificationsSettings />;
}

export function renderSharingPage() {
  return <SharingSettings api={window.nesvo.sharing} />;
}

export function renderDataPage({ store }: SettingsPageInputs) {
  return <DataSettings api={desktopApi()} computers={store.computers} />;
}

export function renderAboutPage({
  store,
  setSettingsPage,
  guardEditor,
  onOpenOnboarding,
}: SettingsPageInputs) {
  return (
    <AboutSettings
      api={desktopApi()}
      computers={store.computers}
      onOpenGettingStarted={() => {
        setSettingsPage(null);
        guardEditor(onOpenOnboarding);
      }}
    />
  );
}
