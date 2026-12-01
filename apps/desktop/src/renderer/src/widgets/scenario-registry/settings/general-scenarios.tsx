import type { Scenario } from '../scenario';
import {
  localComputer,
  REMOTE_HOST_ID,
  sshComputer,
} from '../fixtures/computers';
import { GeneralPage } from './general-page';
import { rejected, resolved, settingsApi } from './settings-api';
import {
  claudeWithStatus,
  failedProvider,
  loadingProvider,
} from './settings-fixtures';
import { clickButton, scrollToText } from './settings-play';

export const generalScenarios: Scenario[] = [
  {
    id: 'ST-09',
    name: 'Connected to Local, each provider ready',
    render: context => <GeneralPage context={context} />,
  },
  {
    id: 'ST-10',
    name: 'Computer connecting, refresh disabled',
    render: context => (
      <GeneralPage
        context={context}
        connection="connecting"
        computer={localComputer({ status: 'connecting' })}
      />
    ),
  },
  {
    id: 'ST-11',
    name: 'Computer error with a last-synced snapshot',
    render: context => (
      <GeneralPage
        context={context}
        connection="unavailable"
        hostId={REMOTE_HOST_ID}
        computer={sshComputer({
          status: 'error',
          error: 'SSH connection to build-vps.internal timed out after 20 s.',
          lastSyncedAt: context.clock.hoursAgo(3),
        })}
      />
    ),
  },
  {
    id: 'ST-12',
    name: 'Remote computer name in the connection row',
    render: context => (
      <GeneralPage
        context={context}
        hostId={REMOTE_HOST_ID}
        computer={sshComputer()}
      />
    ),
  },
  {
    id: 'ST-13',
    name: 'Provider loading',
    render: context => (
      <GeneralPage
        context={context}
        providerStates={{ 'Claude Code': loadingProvider }}
      />
    ),
  },
  {
    id: 'ST-14',
    name: 'Provider check error',
    render: context => (
      <GeneralPage
        context={context}
        providerStates={{
          Codex: failedProvider(
            'codex exited with code 1: failed to read ~/.codex/config.toml.',
          ),
        }}
      />
    ),
  },
  {
    id: 'ST-15',
    name: 'Provider not signed in, with sign-in hint',
    render: context => (
      <GeneralPage
        context={context}
        providerStates={{ 'Claude Code': claudeWithStatus('unauthenticated') }}
      />
    ),
  },
  {
    id: 'ST-16',
    name: 'Provider status detail line',
    render: context => (
      <GeneralPage
        context={context}
        providerStates={{
          'Claude Code': claudeWithStatus(
            'error',
            'claude --version returned an unexpected format.\nReinstall Claude Code or update Nesvo.',
          ),
        }}
      />
    ),
  },
  {
    id: 'ST-17',
    name: 'Running apps switch section',
    render: context => (
      <GeneralPage
        context={context}
        api={settingsApi({
          configuration: {
            profile: resolved({
              experimentalFeatures: { mode: 'all' as const },
              runningApps: true,
            }),
          },
        })}
      />
    ),
    play: () => scrollToText('Show running apps'),
  },
  {
    id: 'ST-18',
    name: 'Logs folder could not be opened',
    render: context => (
      <GeneralPage
        context={context}
        api={settingsApi({ openLogs: rejected('Access denied.') })}
      />
    ),
    play: async () => {
      await clickButton('Open logs');
      await scrollToText('The logs folder could not be opened.');
    },
  },
];
