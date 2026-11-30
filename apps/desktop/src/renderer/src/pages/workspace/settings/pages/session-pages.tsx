import { FeatureGate } from '@/features/feature-visibility/feature-gate';
import { ManagerImportPicker } from '@/features/import-manager';
import { SessionControlSettings } from '@/widgets/session-control-settings';
import { ExternalSessionSettings } from '@/widgets/settings/external-session-settings';
import { SessionWatcherSettings } from '@/widgets/settings/session-watcher-settings';
import { desktopApi } from '../../use-sessions';
import type { ReactElement } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import type { Computer } from '@nesvo/contracts';

type ImportPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
};

export function ImportPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
}: ImportPageProps) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <ManagerImportPicker
        key={settingsHostId}
        api={window.nesvo}
        computer={settingsComputer}
      />
    </div>
  );
}

type SessionControlPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
  store: WorkspaceStore;
};

export function SessionControlPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  store,
}: SessionControlPageProps) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <SessionControlSettings
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
        api={desktopApi(settingsHostId)}
      />
      <FeatureGate area="external-messages">
        <ExternalSessionSettings
          key={'external:' + settingsHostId}
          hostId={settingsHostId}
          ready={
            store.hostReady(settingsHostId) &&
            !!settingsComputer?.capabilities.includes(
              'external-session-messages',
            )
          }
          sessions={store.sessions.filter(
            session => session.hostId === settingsHostId && !session.archivedAt,
          )}
        />
      </FeatureGate>
      <FeatureGate area="external-messages">
        <SessionWatcherSettings
          key={'watchers:' + settingsHostId}
          hostId={settingsHostId}
          ready={
            store.hostReady(settingsHostId) &&
            !!settingsComputer?.capabilities.includes(
              'session-message-watchers',
            )
          }
          defaultSession={store.sessions.find(
            session => session.hostId === settingsHostId && !session.archivedAt,
          )}
          sessions={store.sessions.filter(
            session => session.hostId === settingsHostId && !session.archivedAt,
          )}
          groups={store.groups(settingsHostId)}
        />
      </FeatureGate>
    </div>
  );
}
