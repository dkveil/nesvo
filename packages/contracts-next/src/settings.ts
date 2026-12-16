import { z } from 'zod';

export const HostSettings = z.object({ fullAccessEnabled: z.boolean() });
export type HostSettings = z.infer<typeof HostSettings>;

export const settingsMethods = {
  'settings.get': {
    params: z.object({}).strict(),
    result: HostSettings,
  },
  'settings.setFullAccess': {
    params: z.object({ enabled: z.boolean() }).strict(),
    result: HostSettings,
  },
} as const;
