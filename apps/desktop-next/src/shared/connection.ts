import { HostHealth } from '@nesvo/contracts-next';
import { z } from 'zod';

export const ConnectionState = z.discriminatedUnion('status', [
  z.object({ status: z.literal('starting') }),
  z.object({ status: z.literal('connected'), health: HostHealth }),
  z.object({ status: z.literal('unavailable'), reason: z.string() }),
]);
export type ConnectionState = z.infer<typeof ConnectionState>;

export const IpcResult = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), value: z.unknown() }),
  z.object({
    ok: z.literal(false),
    code: z.string(),
    message: z.string(),
  }),
]);
export type IpcResult = z.infer<typeof IpcResult>;

export const CHANNEL_PREFIX = 'nesvo-next:';
export const EVENT_CHANNEL = 'nesvo-next:event';
export const CONNECTION_CHANNEL = 'nesvo-next:connection';
