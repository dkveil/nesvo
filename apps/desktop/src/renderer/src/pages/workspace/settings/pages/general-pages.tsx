import {
  AboutSettings,
  AppearanceSettings,
  DataSettings,
  GeneralSettings,
  KeyboardShortcutsSettings,
  NotificationsSettings,
  SharingSettings,
  type SettingsPage,
} from '@/widgets/settings';
import { desktopApi } from '../../use-sessions';
import type { Dispatch, SetStateAction } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import type { Computer } from '@nesvo/contracts';

type GeneralPageProps = {
  connection: 'connecting' | 'ready' | 'unavailable';
  selectedComputer: Computer | undefined;
  selectedHostId: string;
  store: WorkspaceStore;
};

export function GeneralPage({
  connection,
  selectedComputer,
  selectedHostId,
  store,
}: GeneralPageProps) {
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

export function AppearancePage() {
  return <AppearanceSettings api={desktopApi()} />;
}

export function ShortcutsPage() {
  return <KeyboardShortcutsSettings />;
}

export function NotificationsPage() {
  return <NotificationsSettings />;
}

export function SharingPage() {
  return <SharingSettings api={window.nesvo.sharing} />;
}

type DataPageProps = {
  store: WorkspaceStore;
};

export function DataPage({ store }: DataPageProps) {
  return <DataSettings api={desktopApi()} computers={store.computers} />;
}

type AboutPageProps = {
  store: WorkspaceStore;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  guardEditor: (proceed: () => void) => void;
  onOpenOnboarding: () => void;
};

export function AboutPage({
  store,
  setSettingsPage,
  guardEditor,
  onOpenOnboarding,
}: AboutPageProps) {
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
