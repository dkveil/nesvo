import type { ReactNode } from 'react';
import type {
  ClaudeAutonomyInput,
  DesktopApi,
  DesktopUpdateStatus,
} from '@nesvo/contracts';
import { UpdateSettings } from '@/widgets/settings/update-settings';
import type { Scenario, ScenarioContext } from '../scenario';
import { clipboardWith as clipboard } from './global-overrides';
import type { GlobalOverride } from './scoped-globals';
import {
  pending,
  rejected,
  resolved,
  settingsApi,
  type SettingsApiOverrides,
} from './settings-api';
import { SettingsFrame } from './settings-frame';
import {
  clickButton,
  clickLabelled,
  clickSelector,
  scrollToText,
} from './settings-play';
import { aboutInfo, claudePermissions, updateStatus } from './system-fixtures';
import { AboutPage, NotificationsPage, PermissionPage } from './system-pages';

const readThen =
  (
    context: ScenarioContext,
    change: () => Promise<never>,
  ): DesktopApi['claudeAutonomy'] =>
  (input: ClaudeAutonomyInput) =>
    input.action === 'read'
      ? Promise.resolve(claudePermissions(context, false))
      : change();

const failingProfile = (overrides: SettingsApiOverrides = {}) => ({
  ...overrides,
  configuration: {
    profile: (input: { action: string }) =>
      input.action === 'save'
        ? Promise.reject(new Error('The settings file is locked.'))
        : Promise.resolve({ experimentalFeatures: { mode: 'all' as const } }),
  },
});

const updatesPage = (
  context: ScenarioContext,
  status: DesktopApi['updates']['status'],
) => (
  <SettingsFrame
    page="about"
    now={context.clock.now}
    api={settingsApi({ updates: { status } })}
  >
    {preload => <UpdateSettings api={preload.updates} />}
  </SettingsFrame>
);

const updateWith = (
  context: ScenarioContext,
  overrides: Partial<DesktopUpdateStatus> & {
    phase: DesktopUpdateStatus['phase'];
  },
) => updatesPage(context, resolved(updateStatus(overrides)));

const aboutActionError = (
  id: string,
  name: string,
  overrides: SettingsApiOverrides,
  action: () => Promise<void>,
  globals?: GlobalOverride[],
): Scenario => ({
  id,
  name,
  render: () => <AboutPage overrides={overrides} globals={globals} />,
  play: async () => {
    await action();
    await scrollToText('could not');
  },
});

const section = (
  id: string,
  name: string,
  render: (context: ScenarioContext) => ReactNode,
) => ({
  id,
  name,
  render,
});

export const systemScenarios: Scenario[] = [
  {
    id: 'ST-38',
    name: 'Permissions, computer not ready',
    render: context => <PermissionPage context={context} ready={false} />,
  },
  {
    id: 'ST-39',
    name: 'Permissions loading',
    render: context => (
      <PermissionPage context={context} claudeAutonomy={pending} />
    ),
  },
  {
    id: 'ST-40',
    name: 'Permissions load error',
    render: context => (
      <PermissionPage
        context={context}
        claudeAutonomy={rejected('Claude Code settings could not be read.')}
      />
    ),
  },
  {
    id: 'ST-41',
    name: 'Full access off',
    render: context => <PermissionPage context={context} />,
  },
  {
    id: 'ST-42',
    name: 'Full access on, warning tone',
    render: context => (
      <PermissionPage
        context={context}
        claudeAutonomy={resolved(claudePermissions(context, true))}
      />
    ),
  },
  {
    id: 'ST-43',
    name: 'Full access saving, switch disabled',
    render: context => (
      <PermissionPage
        context={context}
        claudeAutonomy={readThen(context, pending)}
      />
    ),
    play: () => clickLabelled('Allow Full access mode'),
  },
  {
    id: 'ST-44',
    name: 'Full access save failure',
    render: context => (
      <PermissionPage
        context={context}
        claudeAutonomy={readThen(
          context,
          rejected('Another window changed Full access. Reload and try again.'),
        )}
      />
    ),
    play: () => clickLabelled('Allow Full access mode'),
  },
  section('ST-45', 'Notifications on', () => <NotificationsPage />),
  section('ST-46', 'Notifications off, test disabled', () => (
    <NotificationsPage enabled={false} />
  )),
  {
    id: 'ST-47b',
    name: 'Test notification sent',
    render: () => <NotificationsPage />,
    play: () => clickButton('Send test notification'),
  },
  {
    id: 'ST-47c',
    name: 'Test notification, permission denied hint',
    render: () => <NotificationsPage permission="denied" />,
    play: () => clickButton('Send test notification'),
  },
  {
    id: 'ST-47d',
    name: 'Test notification row with a save error',
    render: () => <NotificationsPage overrides={failingProfile()} />,
    play: () => clickSelector('#settings-notifications'),
  },
  section('ST-49', 'Keep running in background, other-OS copy', () => (
    <NotificationsPage />
  )),
  section('ST-50', 'Background setting still reading', () => (
    <NotificationsPage overrides={{ keepRunningInBackground: pending }} />
  )),
  section('ST-51a', 'Background setting read error', () => (
    <NotificationsPage
      overrides={{
        keepRunningInBackground: rejected('The app settings are unavailable.'),
      }}
    />
  )),
  {
    id: 'ST-51b',
    name: 'Background setting save error',
    render: () => (
      <NotificationsPage
        overrides={{
          setKeepRunningInBackground: rejected('The tray is unavailable.'),
        }}
      />
    ),
    play: () => clickSelector('#settings-background'),
  },
  {
    id: 'ST-52',
    name: 'Notification preference save error',
    render: () => (
      <NotificationsPage enabled={false} overrides={failingProfile()} />
    ),
    play: () => clickSelector('#settings-notifications'),
  },
  section('ST-53', 'Updates unavailable in this run', context =>
    updateWith(context, { phase: 'disabled' }),
  ),
  section('ST-54', 'Updates idle', context =>
    updateWith(context, { phase: 'idle' }),
  ),
  section('ST-55', 'Updates checking', context =>
    updateWith(context, { phase: 'checking' }),
  ),
  {
    id: 'ST-56',
    name: 'Updates current, checked just now',
    render: context =>
      updateWith(context, {
        phase: 'current',
        checkedAt: context.clock.minutesAgo(0),
      }),
  },
  {
    id: 'ST-57',
    name: 'Updates current, checked some time ago',
    render: context =>
      updateWith(context, {
        phase: 'current',
        checkedAt: context.clock.minutesAgo(12),
      }),
  },
  section('ST-58', 'Update available', context =>
    updateWith(context, {
      phase: 'available',
      availableVersion: '0.0.1-alpha.7',
      automaticDownload: false,
    }),
  ),
  section('ST-59a', 'Update downloading with percent', context =>
    updateWith(context, {
      phase: 'downloading',
      availableVersion: '0.0.1-alpha.7',
      downloadPercent: 42,
    }),
  ),
  section('ST-59b', 'Update downloading without percent', context =>
    updateWith(context, {
      phase: 'downloading',
      availableVersion: '0.0.1-alpha.7',
    }),
  ),
  section('ST-60', 'Update ready, restart now', context =>
    updateWith(context, { phase: 'ready', availableVersion: '0.0.1-alpha.7' }),
  ),
  section('ST-61', 'Update restarting', context =>
    updateWith(context, {
      phase: 'restarting',
      availableVersion: '0.0.1-alpha.7',
    }),
  ),
  section('ST-62', 'Update error with Retry', context =>
    updateWith(context, {
      phase: 'error',
      availableVersion: '0.0.1-alpha.7',
      retry: 'download',
      detail:
        'The update signature could not be verified. Download manually from https://nesvo.dev/download.',
    }),
  ),
  section('ST-63', 'Update status loading', context =>
    updatesPage(context, pending),
  ),
  section('ST-64', 'Update error line under the row', context =>
    updatesPage(context, rejected('The updater is not running.')),
  ),
  section('ST-65', 'Automatic download switch disabled', context =>
    updateWith(context, { phase: 'disabled', automaticDownload: false }),
  ),
  section('ST-66', 'About, packaged build', () => <AboutPage />),
  section('ST-67', 'About, unpackaged build', () => (
    <AboutPage
      overrides={{ about: resolved(aboutInfo({ packaged: false })) }}
    />
  )),
  {
    id: 'ST-68',
    name: 'About loading, paths show an ellipsis',
    render: () => <AboutPage overrides={{ about: pending }} />,
    play: () => scrollToText('Data folder'),
  },
  section('ST-69', 'About read error', () => (
    <AboutPage
      overrides={{ about: rejected('The app details are unavailable.') }}
    />
  )),
  {
    id: 'ST-70',
    name: 'Diagnostics copied',
    render: () => <AboutPage globals={[clipboard(async () => undefined)]} />,
    play: () => clickButton('Copy diagnostics'),
  },
  {
    id: 'ST-71',
    name: 'Help section with Getting started',
    render: () => <AboutPage />,
    play: () => scrollToText('Getting started'),
  },
  aboutActionError(
    'ST-72a',
    'About action error: logs',
    { openLogs: rejected('Access denied.') },
    () => clickButton('Open logs'),
  ),
  aboutActionError(
    'ST-72b',
    'About action error: data folder',
    { showDataDirectory: rejected('Access denied.') },
    () => clickButton('Show in folder'),
  ),
  aboutActionError(
    'ST-72c',
    'About action error: licenses',
    { openLicenses: rejected('Missing notices file.') },
    () => clickButton('Third-party licenses'),
  ),
  aboutActionError(
    'ST-72d',
    'About action error: copy diagnostics',
    {},
    () => clickButton('Copy diagnostics'),
    [clipboard(() => Promise.reject(new Error('Clipboard blocked.')))],
  ),
];
