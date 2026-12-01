import type {
  DesktopApi,
  SessionMessageWatcherInput,
  SessionMessageWatcherReply,
} from '@nesvo/contracts';
import { SessionWatcherSettings } from '@/widgets/settings/session-watcher-settings';
import type { ScenarioContext } from '../scenario';
import { pending, settingsApi } from './settings-api';
import { SettingsFrame } from './settings-frame';
import {
  defaultWatcherSession,
  watcherGroups,
  watcherListing,
  watcherSessions,
} from './watcher-fixtures';

export type WatcherAnswer = (
  input: SessionMessageWatcherInput,
) => Promise<SessionMessageWatcherReply> | undefined;

type WatcherPageProps = {
  context: ScenarioContext;
  ready?: boolean;
  listing?: SessionMessageWatcherReply | null;
  answer?: WatcherAnswer;
};

export const WatcherPage = ({
  context,
  ready = true,
  listing = watcherListing(context),
  answer,
}: WatcherPageProps) => {
  const watchers: DesktopApi['sessionMessageWatchers'] = input =>
    answer?.(input) ??
    (input.action === 'read' && listing ? Promise.resolve(listing) : pending());
  return (
    <SettingsFrame
      page="session-control"
      api={settingsApi({ sessionMessageWatchers: watchers })}
    >
      {() => (
        <SessionWatcherSettings
          hostId="local"
          ready={ready}
          defaultSession={defaultWatcherSession}
          sessions={watcherSessions}
          groups={watcherGroups}
        />
      )}
    </SettingsFrame>
  );
};
