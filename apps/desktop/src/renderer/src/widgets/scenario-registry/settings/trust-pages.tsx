import type {
  Computer,
  DesktopApi,
  RepositoryTrustSettings,
} from '@nesvo/contracts';
import { DevicesSettings } from '@/widgets/settings/devices-settings';
import { RestrictionsSettings } from '@/widgets/settings/restrictions-settings';
import { RepositoryTrustSettings as RepositoryTrust } from '@/widgets/settings/repository-trust-settings';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { cliInstallation, devices } from './device-fixtures';
import type { GlobalOverride } from './scoped-globals';
import {
  pending,
  resolved,
  settingsApi,
  type SettingsApiOverrides,
} from './settings-api';
import { SettingsFrame } from './settings-frame';
import { repositoryTrust } from './trust-fixtures';

type TrustPageProps = {
  context: ScenarioContext;
  ready?: boolean;
  data?: RepositoryTrustSettings | null;
  failure?: string;
  overrides?: SettingsApiOverrides;
};

export const TrustPage = ({
  context,
  ready = true,
  data = repositoryTrust(context),
  failure,
  overrides,
}: TrustPageProps) => {
  const read: DesktopApi['repositoryTrustSettings'] = failure
    ? () => Promise.reject(new Error(failure))
    : data
      ? async () => data
      : pending;
  return (
    <SettingsFrame
      page="permissions"
      api={settingsApi({ repositoryTrustSettings: read, ...overrides })}
    >
      {() => <RepositoryTrust hostId="local" ready={ready} />}
    </SettingsFrame>
  );
};

type RestrictionsPageProps = {
  onboarding?: boolean;
  overrides?: SettingsApiOverrides;
};

export const RestrictionsPage = ({
  onboarding,
  overrides,
}: RestrictionsPageProps) => (
  <SettingsFrame page="general" api={settingsApi(overrides)}>
    {() => <RestrictionsSettings onboarding={onboarding} />}
  </SettingsFrame>
);

type DevicesPageProps = {
  context: ScenarioContext;
  computer?: Computer;
  overrides?: SettingsApiOverrides;
  globals?: GlobalOverride[];
};

export const DevicesPage = ({
  context,
  computer = localComputer(),
  overrides,
  globals,
}: DevicesPageProps) => (
  <SettingsFrame
    page="devices"
    overrides={globals}
    api={settingsApi({
      listExternalInboxDevices: resolved(devices(context)),
      readInboxCliInstallation: resolved(cliInstallation),
      ...overrides,
    })}
  >
    {preload => <DevicesSettings computer={computer} api={preload} />}
  </SettingsFrame>
);
