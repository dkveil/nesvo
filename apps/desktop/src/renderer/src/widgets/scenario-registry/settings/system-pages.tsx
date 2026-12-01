import { lazy } from 'react';
import type { DesktopApi } from '@nesvo/contracts';
import { AboutSettings } from '@/widgets/settings/about-settings';
import { PermissionSettings } from '@/widgets/settings/permission-settings';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { diskSpaceRead, toolPathRead } from './configuration-fixtures';
import type { GlobalOverride } from './scoped-globals';
import {
  resolved,
  settingsApi,
  type SettingsApiOverrides,
} from './settings-api';
import { SettingsFrame } from './settings-frame';
import { aboutInfo, claudePermissions, updateStatus } from './system-fixtures';

const NOTIFICATIONS_KEY = 'nesvo.desktop-notifications.v1';

const NotificationsSettings = lazy(() =>
  import('@/widgets/settings/notifications-settings').then(module => ({
    default: module.NotificationsSettings,
  })),
);

type PermissionPageProps = {
  context: ScenarioContext;
  ready?: boolean;
  claudeAutonomy?: DesktopApi['claudeAutonomy'];
};

export const PermissionPage = ({
  context,
  ready = true,
  claudeAutonomy = resolved(claudePermissions(context, false)),
}: PermissionPageProps) => (
  <SettingsFrame page="permissions" api={settingsApi({ claudeAutonomy })}>
    {() => (
      <PermissionSettings
        hostId="local"
        ready={ready}
        onChange={() => undefined}
      />
    )}
  </SettingsFrame>
);

const notificationStub = (permission: NotificationPermission) =>
  class {
    static permission = permission;
    static requestPermission = async () => permission;
    onclick: (() => void) | null = null;
  };

type NotificationsPageProps = {
  enabled?: boolean;
  permission?: NotificationPermission;
  overrides?: SettingsApiOverrides;
};

export const NotificationsPage = ({
  enabled = true,
  permission = 'granted',
  overrides,
}: NotificationsPageProps) => (
  <SettingsFrame
    page="notifications"
    api={settingsApi({
      keepRunningInBackground: resolved(true),
      ...overrides,
    })}
    storage={{ [NOTIFICATIONS_KEY]: enabled ? null : 'false' }}
    overrides={[
      {
        target: window,
        key: 'Notification',
        value: notificationStub(permission),
      },
    ]}
  >
    {() => <NotificationsSettings />}
  </SettingsFrame>
);

type AboutPageProps = {
  overrides?: SettingsApiOverrides;
  globals?: GlobalOverride[];
};

export const AboutPage = ({ overrides, globals }: AboutPageProps) => (
  <SettingsFrame
    page="about"
    overrides={globals}
    api={settingsApi({
      about: resolved(aboutInfo()),
      updates: {
        status: resolved(
          updateStatus({ phase: 'idle', automaticDownload: true }),
        ),
      },
      configuration: {
        toolPath: resolved(toolPathRead(['~/tools/bin'])),
        diskSpace: resolved(diskSpaceRead(5)),
      },
      ...overrides,
    })}
  >
    {preload => (
      <AboutSettings
        api={preload}
        computers={[localComputer()]}
        onOpenGettingStarted={() => undefined}
      />
    )}
  </SettingsFrame>
);
