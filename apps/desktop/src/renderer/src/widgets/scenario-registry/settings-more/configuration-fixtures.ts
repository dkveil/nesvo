import {
  configurationChangeSchema,
  configurationDeviceSchema,
  type ConfigurationChange,
  type ConfigurationDevice,
} from '@nesvo/contracts';
import type { HostedConfigurationChange } from '@/features/configuration/use-configuration-changes';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { FIXTURE_HASH, fixtureId } from '../fixtures/fixture-id';

export const DEVICE_ID = fixtureId(3401, 900);
export const SESSION_ID = fixtureId(3401, 901);
export const RUN_ID = fixtureId(3401, 902);

export const RULE_DIFF = [
  '--- a/inbox-rules/triage-bugs.md',
  '+++ b/inbox-rules/triage-bugs.md',
  '@@ -1,5 +1,6 @@',
  ' ---',
  ' name: triage-bugs',
  '-route: inbox',
  '+route: parent',
  '+priority: high',
  ' ---',
  ' Send failing CI runs on main to the parent session.',
].join('\n');

type ChangeOverrides = Partial<ConfigurationChange>;

export const createChangeFactory = (clock: FixtureClock, namespace: number) => {
  let sequence = 0;
  return (overrides: ChangeOverrides = {}): HostedConfigurationChange => {
    sequence += 1;
    return {
      ...configurationChangeSchema.parse({
        id: fixtureId(namespace, sequence),
        revision: 1,
        target: {
          area: 'inbox-rules',
          scope: { kind: 'global' },
          name: 'triage-bugs',
        },
        operation: 'update',
        baseVersion: { type: 'hash', hash: FIXTURE_HASH },
        resultingVersion: null,
        source: {
          kind: 'device',
          deviceId: DEVICE_ID,
          name: 'Work laptop CLI',
        },
        status: 'pending',
        classification: 'review',
        diff: { text: RULE_DIFF, truncated: false },
        createdAt: clock.minutesAgo(40 + sequence),
        updatedAt: clock.minutesAgo(20 + sequence),
        decidedBy: null,
        ...overrides,
      }),
      hostId: 'local',
    };
  };
};

export const appliedOverrides = (clock: FixtureClock): ChangeOverrides => ({
  status: 'applied',
  resultingVersion: { type: 'hash', hash: 'b'.repeat(64) },
  decidedBy: 'owner',
  updatedAt: clock.hoursAgo(3),
});

export const buildDevices = (clock: FixtureClock): ConfigurationDevice[] =>
  [
    {
      id: DEVICE_ID,
      name: 'Work laptop CLI',
      createdAt: clock.daysAgo(12),
      grants: [
        {
          area: 'inbox-rules',
          verbs: ['read', 'propose'],
          global: true,
          projects: [],
        },
        {
          area: 'workflows',
          verbs: ['read', 'propose', 'apply'],
          global: true,
          projects: [],
        },
      ],
    },
    {
      id: fixtureId(3401, 903),
      name: 'Home server agent',
      createdAt: clock.daysAgo(3),
      grants: [
        { area: 'all', verbs: ['read'], global: true, projects: [] },
        {
          area: 'decisions',
          verbs: ['read', 'apply'],
          global: true,
          projects: [],
        },
      ],
    },
  ].map(device => configurationDeviceSchema.parse(device));
