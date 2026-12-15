import { z } from 'zod';
import { Message, Session } from './sessions.ts';

export const HostEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('session.updated'), session: Session }),
  z.object({ type: z.literal('message.updated'), message: Message }),
]);
export type HostEvent = z.infer<typeof HostEvent>;

export const EventEnvelope = z.object({
  type: z.literal('event'),
  event: HostEvent,
});
export type EventEnvelope = z.infer<typeof EventEnvelope>;
