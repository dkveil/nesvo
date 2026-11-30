import { useEffect, useState } from 'react';
import type { ThreadSetup } from '@/features/new-thread';
import type { SettingsPage } from '@/widgets/settings';
import { useSetupDrift } from '@/widgets/settings/use-setup-drift';
import type { SettingsAuthorityReview } from '@/features/configuration/authority-review';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

export function useSettingsState() {
  const [accountSettingsHostId, setAccountSettingsHostId] = useState<string>();
  const [settingsPage, setSettingsPage] = useState<SettingsPage | null>(null);
  const [changedSetupHosts, setChangedSetupHosts] = useState<string[]>([]);
  useEffect(
    () =>
      window.nesvo?.subscribe(event => {
        if (
          event.type === 'configuration-changed' &&
          event.change.source.kind === 'system' &&
          event.change.target.area === 'setup-profile' &&
          event.change.status === 'applied'
        )
          setChangedSetupHosts(previous =>
            previous.includes(event.hostId)
              ? previous
              : [...previous, event.hostId],
          );
      }),
    [],
  );
  const [editProfileRouting, setEditProfileRouting] = useState(false);
  const [setupReviewDirectory, setSetupReviewDirectory] = useState<string>();
  const [authoritySettings, setAuthoritySettings] =
    useState<SettingsAuthorityReview | null>(null);
  return {
    accountSettingsHostId,
    setAccountSettingsHostId,
    settingsPage,
    setSettingsPage,
    changedSetupHosts,
    setChangedSetupHosts,
    editProfileRouting,
    setEditProfileRouting,
    setupReviewDirectory,
    setSetupReviewDirectory,
    authoritySettings,
    setAuthoritySettings,
  };
}

type UseSettingsComputerInput = {
  store: WorkspaceStore;
  accountSettingsHostId: string | undefined;
  creating: boolean;
  threadSetup: ThreadSetup;
  selectedHostId: string;
};

export function useSettingsComputer({
  store,
  accountSettingsHostId,
  creating,
  threadSetup,
  selectedHostId,
}: UseSettingsComputerInput) {
  const settingsComputer =
    store.computers.find(computer => computer.id === accountSettingsHostId) ??
    store.computers.find(
      computer =>
        computer.id === (creating ? threadSetup.hostId : selectedHostId),
    );
  const settingsHostId = settingsComputer?.id ?? 'local';
  return { settingsComputer, settingsHostId };
}

type UseSettingsSetupInput = {
  store: WorkspaceStore;
  breadcrumbHostId: string;
  settingsPage: SettingsPage | null;
  changedSetupHosts: string[];
};

export function useSettingsSetup({
  store,
  breadcrumbHostId,
  settingsPage,
  changedSetupHosts,
}: UseSettingsSetupInput) {
  const setupComputer = store.computers.find(
    computer => computer.id === breadcrumbHostId,
  );
  const setupDrift = useSetupDrift(
    setupComputer,
    settingsPage !== 'your-setup',
  );
  const setupChangedHere =
    changedSetupHosts.includes(breadcrumbHostId) || setupDrift.count > 0;
  return { setupComputer, setupDrift, setupChangedHere };
}
