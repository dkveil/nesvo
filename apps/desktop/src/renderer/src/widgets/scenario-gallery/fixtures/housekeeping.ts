import { sessionGroupSchema, type SessionGroup } from '@nesvo/contracts';
import type { SidebarHousekeeping } from '@/widgets/session-sidebar';
import type { FixtureClock } from './fixture-clock';

type GroupInput = {
  clock: FixtureClock;
  id: string;
  name: string;
  parentId?: string | null;
  order?: number;
};

export const buildGroup = ({
  clock,
  id,
  name,
  parentId = null,
  order = 0,
}: GroupInput): SessionGroup =>
  sessionGroupSchema.parse({
    id,
    parentId,
    name,
    order,
    defaults: {},
    createdAt: clock.daysAgo(7),
    updatedAt: clock.daysAgo(1),
  });

type HousekeepingInput = {
  groups?: Record<string, SessionGroup[]>;
  error?: string;
};

export const buildHousekeeping = ({
  groups = {},
  error = '',
}: HousekeepingInput = {}): SidebarHousekeeping => ({
  supports: () => true,
  groups: hostId => groups[hostId] ?? [],
  createGroup: async () => null,
  renameGroup: async () => undefined,
  updateDefaults: async () => true,
  moveGroup: async () => undefined,
  deleteGroup: async () => undefined,
  moveSession: async () => undefined,
  renameSession: async () => undefined,
  setPinned: async () => undefined,
  setArchived: async () => true,
  createInGroup: () => undefined,
  error,
  clearError: () => undefined,
});
