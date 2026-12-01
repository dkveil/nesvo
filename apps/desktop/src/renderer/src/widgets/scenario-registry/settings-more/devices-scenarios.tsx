import {
  configurationDeviceSchema,
  mobileGatewayStatusSchema,
  mobilePairingSchema,
  type Computer,
  type DesktopApi,
  type MobileGatewayStatus,
  type MobilePairing,
} from '@nesvo/contracts';
import { MobileAccess } from '@/features/mobile-access';
import type { SettingsAuthorityReview } from '@/features/configuration/authority-review';
import { ConfigurationDevicesSettings } from '@/widgets/settings/configuration-settings';
import type { Scenario, ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { stubConfigurationApi } from '../fixtures/stub-api';
import { openMenu, typeInto, waitFor } from '../scenario-play';
import { GrantsHarness } from './grants-harness';
import { SettingsHarness } from './settings-harness';
import {
  chooseOption,
  clickButton,
  settingsApi,
  waitForText,
} from './settings-play';
import { buildDevices } from './configuration-fixtures';

type ConfigurationApi = DesktopApi['configuration'];

const DEVICE_TOKEN = 'nesvo_cfg_7Q2xV9pLm4Ns8Rt1Kd6Hw3Zy5Bf0Jc2Ga9Ue4Oi7';
const GRANT_CHANGED = 'The proposing device grant changed after this proposal.';

const reviewLink = (index: number) => ({
  id: fixtureId(3430, index),
  revision: 1,
  actionId: fixtureId(3431, index),
  reviewRevocation: false,
});

type DevicesOptions = {
  computer?: Computer;
  configuration?: Partial<ConfigurationApi>;
  review?: Extract<SettingsAuthorityReview, { kind: 'devices' }>;
};

const devices = ({
  computer = localComputer(),
  configuration = {},
  review,
}: DevicesOptions) => (
  <SettingsHarness
    label="Devices"
    api={settingsApi({ configuration: stubConfigurationApi(configuration) })}
  >
    <ConfigurationDevicesSettings computer={computer} review={review} />
  </SettingsHarness>
);

const listedDevices = (
  context: ScenarioContext,
  configuration: Partial<ConfigurationApi> = {},
) =>
  devices({
    configuration: {
      devices: async () => buildDevices(context.clock),
      ...configuration,
    },
  });

const grantLevel = (area: string, level: string) =>
  chooseOption(
    () => document.querySelector(`[aria-label="Access to ${area}"]`),
    level,
  );

const startEnrollment = async () => {
  await clickButton('Enroll device');
  typeInto(
    await waitFor(() => document.getElementById('config-device-name')),
    'Release bot',
  );
};

const submitEnrollment = async () => {
  await waitFor(() =>
    document.querySelector<HTMLButtonElement>(
      'button[form="config-device-form"]:not(:disabled)',
    ),
  );
  document
    .querySelector<HTMLFormElement>('#config-device-form')
    ?.requestSubmit();
};

const openDeviceMenu = async () => {
  await waitForText('Work laptop CLI');
  openMenu(
    await waitFor(() => document.querySelector('[aria-label="More actions"]')),
  );
};

const mobileStatus = (overrides: Partial<MobileGatewayStatus> = {}) =>
  mobileGatewayStatusSchema.parse({
    enabled: true,
    serverId: fixtureId(3440, 1),
    url: 'https://studio-mac.tail1234.ts.net',
    clients: 1,
    devices: [],
    ...overrides,
  });

const pairedDevices = (context: ScenarioContext) => [
  {
    id: fixtureId(3440, 2),
    name: 'Pixel 9',
    createdAt: context.clock.daysAgo(6),
    lastSeenAt: context.clock.minutesAgo(8),
  },
  {
    id: fixtureId(3440, 3),
    name: 'iPhone 17',
    createdAt: context.clock.daysAgo(30),
    lastSeenAt: context.clock.daysAgo(4),
  },
];

const pairing = (expiresAt: string): MobilePairing =>
  mobilePairingSchema.parse({
    serverId: fixtureId(3440, 1),
    link: 'nesvo://pair?url=https%3A%2F%2Fstudio-mac.tail1234.ts.net&server=5ce03440-0000-4000-8000-000000000001&secret=Hq3vX8mN2pL5rT9wK4zB7cF1',
    expiresAt,
  });

const FAR_FUTURE = '2099-01-01T00:00:00.000Z';
const LONG_AGO = '2020-01-01T00:00:00.000Z';

type MobileOptions = {
  status?: MobileGatewayStatus | 'pending' | 'error';
  pair?: MobilePairing;
  review?: Extract<SettingsAuthorityReview, { kind: 'phone-access' }>;
  configuration?: Partial<ConfigurationApi>;
};

const failure = () =>
  Promise.reject(
    new Error('The phone gateway could not start: port 8443 is in use.'),
  );

const mobile = ({
  status,
  pair,
  review,
  configuration = {},
}: MobileOptions) => {
  const api = settingsApi({
    configuration: stubConfigurationApi(configuration),
    mobileStatus: () =>
      status === 'pending'
        ? new Promise<never>(() => undefined)
        : status === 'error' || !status
          ? failure()
          : Promise.resolve(status),
    enableMobile: failure,
    disableMobile: failure,
    pairMobile: async () => pair ?? pairing(FAR_FUTURE),
    revokeMobile: failure,
  });
  return (
    <SettingsHarness label="Phone" api={api}>
      <MobileAccess api={api} review={review} />
    </SettingsHarness>
  );
};

const phoneReview = (
  action: 'enable' | 'pair',
): Extract<SettingsAuthorityReview, { kind: 'phone-access' }> => ({
  kind: 'phone-access',
  action,
  hostId: 'local',
  review: reviewLink(action === 'enable' ? 1 : 2),
});

export const devicesScenarios: Scenario[] = [
  {
    id: 'ST-279',
    name: 'Configuration devices: offline',
    width: 'chat',
    render: () =>
      devices({ computer: localComputer({ status: 'disconnected' }) }),
  },
  {
    id: 'ST-280',
    name: 'Configuration devices: loading',
    width: 'chat',
    render: () => devices({}),
  },
  {
    id: 'ST-281',
    name: 'Configuration devices: none',
    width: 'chat',
    render: () => devices({ configuration: { devices: async () => [] } }),
  },
  {
    id: 'ST-282',
    name: 'Configuration devices: list with more actions',
    width: 'chat',
    render: context => listedDevices(context),
    play: openDeviceMenu,
  },
  {
    id: 'ST-283',
    name: 'Configuration devices: enroll device dialog',
    width: 'chat',
    overlay: true,
    render: context => listedDevices(context),
    play: startEnrollment,
  },
  {
    id: 'ST-284',
    name: 'Configuration devices: token shown once',
    width: 'chat',
    overlay: true,
    render: context =>
      listedDevices(context, {
        enroll: async input => ({
          token: DEVICE_TOKEN,
          device: configurationDeviceSchema.parse({
            id: fixtureId(3430, 9),
            name: input.name,
            createdAt: context.clock.minutesAgo(0),
            grants: input.grants,
          }),
        }),
      }),
    play: async () => {
      await startEnrollment();
      await grantLevel('Inbox rules', 'Propose');
      await submitEnrollment();
    },
  },
  {
    id: 'ST-285',
    name: 'Configuration devices: I allow this confirmation',
    width: 'chat',
    overlay: true,
    render: context => listedDevices(context),
    play: async () => {
      await startEnrollment();
      await grantLevel('Permissions', 'Apply');
    },
  },
  {
    id: 'ST-286',
    name: 'Configuration devices: re-review after the device grant changed',
    width: 'chat',
    overlay: true,
    render: context =>
      devices({
        configuration: {
          devices: async () => buildDevices(context.clock),
          completeReview: async () => {
            throw new Error(GRANT_CHANGED);
          },
        },
        review: {
          kind: 'devices',
          name: 'Release bot',
          hostId: 'local',
          review: reviewLink(3),
        },
      }),
    play: async () => {
      await grantLevel('Inbox rules', 'Read');
      await submitEnrollment();
    },
  },
  {
    id: 'ST-287',
    name: 'Configuration devices: revoke device confirmation',
    width: 'chat',
    overlay: true,
    render: context => listedDevices(context),
    play: async () => {
      await openDeviceMenu();
      const item = await waitFor(() =>
        [...document.querySelectorAll('[role="menuitem"]')].find(element =>
          element.textContent?.includes('Revoke device'),
        ),
      );
      (item as HTMLElement | null)?.click();
    },
  },
  {
    id: 'ST-288',
    name: 'Device grant rules: decisions and runs',
    width: 'chat',
    render: () => (
      <SettingsHarness label="Devices">
        <GrantsHarness
          initial={[
            { area: 'runtime', verbs: ['read'], global: true, projects: [] },
            {
              area: 'decisions',
              verbs: ['read', 'apply'],
              global: true,
              projects: [],
            },
            {
              area: 'inbox-rules',
              verbs: ['read', 'propose'],
              global: true,
              projects: [],
            },
          ]}
        />
      </SettingsHarness>
    ),
  },
  {
    id: 'ST-289',
    name: 'Phone access: loading',
    width: 'chat',
    render: () => mobile({ status: 'pending' }),
  },
  {
    id: 'ST-290',
    name: 'Phone access: unavailable',
    width: 'chat',
    render: () => mobile({ status: 'error' }),
  },
  {
    id: 'ST-291',
    name: 'Phone access: off',
    width: 'chat',
    render: () => mobile({ status: mobileStatus({ enabled: false }) }),
  },
  {
    id: 'ST-292',
    name: 'Phone access: on without a pairing link',
    width: 'chat',
    render: () => mobile({ status: mobileStatus() }),
  },
  {
    id: 'ST-293',
    name: 'Phone access: valid pairing link',
    width: 'chat',
    render: () => mobile({ status: mobileStatus() }),
    play: () => clickButton('Create pairing link'),
  },
  {
    id: 'ST-294',
    name: 'Phone access: expired pairing link',
    width: 'chat',
    render: () => mobile({ status: mobileStatus(), pair: pairing(LONG_AGO) }),
    play: () => clickButton('Create pairing link'),
  },
  {
    id: 'ST-295',
    name: 'Phone access: pairing over plain http',
    width: 'chat',
    render: () =>
      mobile({
        status: mobileStatus({ url: 'http://127.0.0.1:8443' }),
      }),
  },
  {
    id: 'ST-296',
    name: 'Phone access: no paired devices',
    width: 'chat',
    render: () => mobile({ status: mobileStatus() }),
  },
  {
    id: 'ST-297',
    name: 'Phone access: paired devices',
    width: 'chat',
    render: context =>
      mobile({
        status: mobileStatus({ devices: pairedDevices(context) }),
      }),
  },
  {
    id: 'ST-298',
    name: 'Phone access: revoke paired device confirmation',
    width: 'chat',
    overlay: true,
    render: context =>
      mobile({
        status: mobileStatus({ devices: pairedDevices(context) }),
      }),
    play: async () => {
      await waitForText('Pixel 9');
      (
        await waitFor(() =>
          document.querySelector('[aria-label="Revoke Pixel 9"]'),
        )
      )?.click();
    },
  },
  {
    id: 'ST-299a',
    name: 'Phone access: proposal to enable',
    width: 'chat',
    render: () =>
      mobile({
        status: mobileStatus({ enabled: false }),
        review: phoneReview('enable'),
      }),
  },
  {
    id: 'ST-299b',
    name: 'Phone access: proposal to pair',
    width: 'chat',
    render: () =>
      mobile({ status: mobileStatus(), review: phoneReview('pair') }),
  },
  {
    id: 'ST-300',
    name: 'Phone access: re-review after the device grant changed',
    width: 'chat',
    render: () =>
      mobile({
        status: mobileStatus({ enabled: false }),
        review: phoneReview('enable'),
        configuration: {
          completeReview: async () => {
            throw new Error(GRANT_CHANGED);
          },
        },
      }),
    play: () => clickButton('Enable phone access'),
  },
  {
    id: 'ST-301',
    name: 'Phone access: error',
    width: 'chat',
    render: () => mobile({ status: mobileStatus({ enabled: false }) }),
    play: () => clickButton('Enable phone access'),
  },
];
