import type { FeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import type { DesktopSession as Session, Computer } from '@nesvo/contracts';
import { providerStatusLabel, type ProviderState } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/status-message';
import type { SettingsPage } from '@/widgets/settings';
import { PanelStrip } from '@/shared/ui/panel';
import type { useSetupDrift } from '@/widgets/settings/use-setup-drift';
import type { Dispatch, SetStateAction } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type ShellBannersProps = {
  isFeatureVisible: FeatureVisibility;
  store: WorkspaceStore;
  providerIssue: null | ProviderState;
  selected: Session | undefined;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  setupChangedHere: boolean;
  setupComputer: undefined | Computer;
  setupDrift: ReturnType<typeof useSetupDrift>;
  setChangedSetupHosts: Dispatch<SetStateAction<string[]>>;
  breadcrumbHostId: string;
  setAccountSettingsHostId: Dispatch<SetStateAction<string | undefined>>;
};

export function ShellBanners({
  isFeatureVisible,
  store,
  providerIssue,
  selected,
  setSettingsPage,
  setupChangedHere,
  setupComputer,
  setupDrift,
  setChangedSetupHosts,
  breadcrumbHostId,
  setAccountSettingsHostId,
}: ShellBannersProps) {
  return (
    <>
      {' '}
      {store.error && (
        <PanelStrip className="flex max-h-32 flex-wrap items-center gap-3 overflow-y-auto px-5 py-2.5">
          <StatusMessage tone="error">{store.error}</StatusMessage>
          <Button variant="ghost" onClick={() => window.location.reload()}>
            Reload window
          </Button>
        </PanelStrip>
      )}
      {providerIssue && selected && (
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 py-2">
          <StatusMessage tone={providerIssue.error ? 'error' : 'warning'}>
            {providerIssue.error ||
              providerStatusLabel(selected.provider, providerIssue)}
          </StatusMessage>
          <Button
            size="xs"
            variant="quiet"

            onClick={() => setSettingsPage('general')}
          >
            View status
          </Button>
        </div>
      )}
      {setupChangedHere && isFeatureVisible('agent-configuration') && (
        <PanelStrip className="flex flex-wrap items-center gap-3 px-5">
          <StatusMessage>
            Setup changed on {setupComputer?.name ?? 'this computer'}.
            {setupDrift.count > 0 &&
              ` ${setupDrift.count} ${setupDrift.count === 1 ? 'finding' : 'findings'} changed.`}
          </StatusMessage>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setupDrift.markViewed();
              setChangedSetupHosts(previous =>
                previous.filter(hostId => hostId !== breadcrumbHostId),
              );
              setAccountSettingsHostId(breadcrumbHostId);
              setSettingsPage('your-setup');
            }}
          >
            Review setup changes
          </Button>
        </PanelStrip>
      )}
    </>
  );
}
