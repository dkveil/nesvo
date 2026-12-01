import type { CoordinatorWakeState } from '@nesvo/contracts';

export const wakeState = (
  overrides: Partial<CoordinatorWakeState> = {},
): CoordinatorWakeState => ({
  sessionId: null,
  enabled: true,
  effective: true,
  revision: 1,
  directChildren: 2,
  pending: 0,
  batchId: null,
  reason: null,
  continueRequired: false,
  ...overrides,
});
