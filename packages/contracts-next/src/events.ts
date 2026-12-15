import { z } from 'zod';

export const HostEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('host.ready') }),
]);
export type HostEvent = z.infer<typeof HostEvent>;

export const EventEnvelope = z.object({
  type: z.literal('event'),
  event: HostEvent,
});
export type EventEnvelope = z.infer<typeof EventEnvelope>;
