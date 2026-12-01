import {
  externalInboxDeviceSchema,
  type DesktopApi,
  type RepositoryTrustSettingsInput,
  type RestrictionKey,
} from '@nesvo/contracts';
import type { Scenario, ScenarioContext } from '../scenario';
import { ALL_CAPABILITIES, localComputer } from '../fixtures/computers';
import { focusVisible } from '../scenario-play';
import {
  authoritySubmission,
  configurationRead,
} from './configuration-fixtures';
import { deviceIds } from './device-fixtures';
import { clipboardWith } from './global-overrides';
import { restrictionStatus } from './restriction-fixtures';
import { pending, rejected, resolved } from './settings-api';
import {
  clickButton,
  clickLabelled,
  fillField,
  findLabelled,
  openSelect,
} from './settings-play';
import { repositoryTrust } from './trust-fixtures';
import { DevicesPage, RestrictionsPage, TrustPage } from './trust-pages';

const confirmInDialog = (label: string) =>
  clickButton(label, '[role="alertdialog"]');

const trustRevokeFailure =
  (context: ScenarioContext): DesktopApi['repositoryTrustSettings'] =>
  (input: RepositoryTrustSettingsInput) =>
    input.action === 'read'
      ? Promise.resolve(repositoryTrust(context))
      : Promise.reject(
          new Error('The rule changed on Studio Mac. Reload and try again.'),
        );

const authorityChange = (
  context: ScenarioContext,
  key: RestrictionKey,
): Partial<DesktopApi['configuration']> => ({
  restriction: (input: { action: string }) =>
    Promise.resolve(
      input.action === 'read'
        ? configurationRead({ area: key, key: 'value' }, null)
        : authoritySubmission(
            context.clock,
            { area: key, key: 'value' },
            '- false\n+ true',
          ),
    ),
});

const ENROLL_TOKEN = `${deviceIds()}.${'k'.repeat(43)}`;

const createToken = async () => {
  await fillField('#inbox-device-name', 'Deploy bot');
  await clickButton('Create token');
};

const enrolled = (context: ScenarioContext) =>
  resolved({
    device: externalInboxDeviceSchema.parse({
      id: deviceIds(),
      name: 'Deploy bot',
      createdAt: context.clock.minutesAgo(0),
    }),
    token: ENROLL_TOKEN,
  });

export const trustScenarios: Scenario[] = [
  {
    id: 'ST-124',
    name: 'Repository trust, unavailable',
    render: context => <TrustPage context={context} ready={false} />,
  },
  {
    id: 'ST-125',
    name: 'Repository trust, loading',
    render: context => <TrustPage context={context} data={null} />,
  },
  {
    id: 'ST-126',
    name: 'Repository trust, load error',
    render: context => (
      <TrustPage
        context={context}
        failure="Repository trust rules could not be read on Studio Mac."
      />
    ),
  },
  {
    id: 'ST-127',
    name: 'Repository trust, no active rules',
    render: context => (
      <TrustPage
        context={context}
        data={repositoryTrust(context, { rules: false })}
      />
    ),
  },
  {
    id: 'ST-128',
    name: 'Repository trust, rules list',
    render: context => <TrustPage context={context} />,
  },
  {
    id: 'ST-129',
    name: 'Add repository pattern dialog',
    render: context => <TrustPage context={context} />,
    play: async () => {
      await clickButton('Add pattern');
      await fillField('#repository-pattern', 'git.example.com/platform/*');
    },
  },
  {
    id: 'ST-130',
    name: 'Repository trust history, empty',
    render: context => (
      <TrustPage
        context={context}
        data={repositoryTrust(context, { history: false })}
      />
    ),
    play: () => clickButton('History'),
  },
  {
    id: 'ST-131',
    name: 'Repository trust history, entries',
    render: context => <TrustPage context={context} />,
    play: () => clickButton('History'),
  },
  {
    id: 'ST-132',
    name: 'Revoke repository trust confirm, with error',
    render: context => (
      <TrustPage
        context={context}
        overrides={{ repositoryTrustSettings: trustRevokeFailure(context) }}
      />
    ),
    play: async () => {
      await clickButton('Revoke');
      await confirmInDialog('Revoke');
    },
  },
  {
    id: 'ST-133',
    name: 'Restrictions, all at defaults in the onboarding summary',
    render: () => <RestrictionsPage onboarding />,
  },
  {
    id: 'ST-134',
    name: 'Restrictions, summary of changed values',
    render: () => (
      <RestrictionsPage
        onboarding
        overrides={{
          restrictions: resolved(
            restrictionStatus({
              'phone-access-allowed': false,
              'notification-content': 'generic',
              'verify-branch-leases': true,
            }),
          ),
        }}
      />
    ),
  },
  {
    id: 'ST-135',
    name: 'Restrictions, a pinned row with lock tooltip',
    render: () => (
      <RestrictionsPage
        overrides={{
          restrictions: resolved(
            restrictionStatus(
              { 'remote-computers-allowed': false },
              { 'remote-computers-allowed': false },
            ),
          ),
        }}
      />
    ),
    play: async () =>
      focusVisible(await findLabelled('Pinned by restrictions.lock.json')),
  },
  {
    id: 'ST-136',
    name: 'Restrictions, notification content select',
    render: () => <RestrictionsPage />,
    play: () => openSelect('[aria-label="Notification content"]'),
  },
  {
    id: 'ST-137',
    name: 'Restrictions, status not loaded, controls disabled',
    render: () => <RestrictionsPage overrides={{ restrictions: pending }} />,
  },
  {
    id: 'ST-138',
    name: 'Confirm change in authority',
    render: context => (
      <RestrictionsPage
        overrides={{
          configuration: authorityChange(context, 'verify-branch-leases'),
        }}
      />
    ),
    play: () => clickLabelled('Verify branch leases'),
  },
  {
    id: 'ST-139',
    name: 'Restrictions error',
    render: () => (
      <RestrictionsPage
        overrides={{
          restrictions: rejected('restrictions.lock.json is not valid JSON.'),
        }}
      />
    ),
  },
  {
    id: 'ST-140',
    name: 'Devices, unavailable',
    render: context => (
      <DevicesPage
        context={context}
        computer={localComputer({
          capabilities: ALL_CAPABILITIES.filter(
            capability => capability !== 'external-inbox',
          ),
        })}
      />
    ),
  },
  {
    id: 'ST-141',
    name: 'Devices, none',
    render: context => (
      <DevicesPage
        context={context}
        overrides={{ listExternalInboxDevices: resolved([]) }}
      />
    ),
  },
  {
    id: 'ST-142',
    name: 'Device token created, shown once',
    render: context => (
      <DevicesPage
        context={context}
        overrides={{ enrollExternalInboxDevice: enrolled(context) }}
      />
    ),
    play: createToken,
  },
  {
    id: 'ST-143',
    name: 'Devices list with revoke',
    render: context => <DevicesPage context={context} />,
  },
  {
    id: 'ST-144a',
    name: 'Devices error: load',
    render: context => (
      <DevicesPage
        context={context}
        overrides={{
          listExternalInboxDevices: rejected('The Inbox store is locked.'),
        }}
      />
    ),
  },
  {
    id: 'ST-144b',
    name: 'Devices error: create',
    render: context => (
      <DevicesPage
        context={context}
        overrides={{
          enrollExternalInboxDevice: rejected('Device limit reached.'),
        }}
      />
    ),
    play: createToken,
  },
  {
    id: 'ST-144c',
    name: 'Devices error: revoke',
    render: context => (
      <DevicesPage
        context={context}
        overrides={{
          revokeExternalInboxDevice: rejected(
            'The device was already removed.',
          ),
        }}
      />
    ),
    play: () => clickLabelled('Revoke Release runner'),
  },
  {
    id: 'ST-144d',
    name: 'Devices error: copy',
    render: context => (
      <DevicesPage
        context={context}
        globals={[
          clipboardWith(() => Promise.reject(new Error('Clipboard blocked.'))),
        ]}
      />
    ),
    play: () => clickButton('Copy command'),
  },
  {
    id: 'ST-145',
    name: 'CLI, finding the bundled CLI',
    render: context => (
      <DevicesPage
        context={context}
        overrides={{ readInboxCliInstallation: pending }}
      />
    ),
  },
  {
    id: 'ST-146',
    name: 'CLI unavailable',
    render: context => (
      <DevicesPage
        context={context}
        overrides={{ readInboxCliInstallation: resolved(null) }}
      />
    ),
  },
  {
    id: 'ST-147',
    name: 'CLI install command and MCP snippets',
    render: context => <DevicesPage context={context} />,
    play: async () => {
      await clickButton(/^Install the Nesvo CLI/);
      await clickButton(/^Connect an MCP client/);
    },
  },
];
