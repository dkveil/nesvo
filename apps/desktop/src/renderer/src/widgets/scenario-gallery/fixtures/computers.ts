import {
  computerSchema,
  hostCapabilitySchema,
  type Computer,
} from '@nesvo/contracts';
import { fixtureId } from './fixture-id';

export const ALL_CAPABILITIES = hostCapabilitySchema.options;

export const REMOTE_HOST_ID = fixtureId(9001, 1);
export const SECOND_REMOTE_HOST_ID = fixtureId(9001, 2);

type ComputerOverrides = Partial<Computer>;

export const buildComputer = (overrides: ComputerOverrides = {}): Computer =>
  computerSchema.parse({
    id: 'local',
    name: 'Studio Mac',
    kind: 'local',
    status: 'connected',
    instanceId: fixtureId(9002, 1),
    lastSyncedAt: null,
    error: null,
    capabilities: [...ALL_CAPABILITIES],
    ...overrides,
  });

export const localComputer = (overrides: ComputerOverrides = {}) =>
  buildComputer(overrides);

export const sshComputer = (overrides: ComputerOverrides = {}) =>
  buildComputer({
    id: REMOTE_HOST_ID,
    name: 'build-vps',
    kind: 'ssh',
    instanceId: fixtureId(9002, 2),
    ssh: {
      name: 'build-vps',
      hostname: 'build-vps.internal',
      username: 'nesvo',
      port: 22,
      entryPath: '/opt/nesvo/host/index.mjs',
      runtimeDirectory: '/home/nesvo/.nesvo',
    },
    ...overrides,
  });

export const secondSshComputer = (overrides: ComputerOverrides = {}) =>
  sshComputer({
    id: SECOND_REMOTE_HOST_ID,
    name: 'gpu-runner-eu-west-with-a-very-long-machine-name',
    instanceId: fixtureId(9002, 3),
    ...overrides,
  });
