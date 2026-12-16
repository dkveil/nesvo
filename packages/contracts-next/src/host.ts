import { z } from 'zod';

export const HostHealth = z.object({
  status: z.literal('ok'),
  version: z.string(),
  schemaVersion: z.number().int().positive(),
  dataDirectory: z.string(),
  pid: z.number().int().positive(),
  startedAt: z.string(),
});
export type HostHealth = z.infer<typeof HostHealth>;

export const hostMethods = {
  'host.health': { params: z.object({}).strict(), result: HostHealth },
} as const;
