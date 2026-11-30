import type { DesktopSession as Session } from '@nesvo/contracts';
import { useProviderProfiles } from '../use-provider-profiles';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseWorkspaceProfilesInput = {
  store: WorkspaceStore;
  selected: Session | undefined;
};

export function useWorkspaceProfiles({
  store,
  selected,
}: UseWorkspaceProfilesInput) {
  const profileCatalog = useProviderProfiles(store.computers);
  const profilesFor = (hostId: string) =>
    profileCatalog.catalogs[hostId]?.profiles ?? [];
  const accountLabel = (session: Session) => {
    const profiles = profilesFor(session.hostId).filter(
      profile => profile.provider === session.provider,
    );
    if (!profiles.length) return undefined;
    return session.profileId
      ? profiles.find(profile => profile.id === session.profileId)?.label
      : 'Default account';
  };
  const selectedAccount = selected ? accountLabel(selected) : undefined;
  return { profileCatalog, profilesFor, accountLabel, selectedAccount };
}
