import { randomUUID } from 'node:crypto';
import type {
  HostMessage,
  HostRequest,
  WorkflowDecisionRefusal,
} from '@nesvo/contracts';

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;
export type LoopbackRequest = DistributiveOmit<HostRequest, 'id'>;
export type DecisionAttempt = {
  id: string;
  actor: WorkflowDecisionRefusal['actor'];
};
export type LoopbackSubmit = (
  request: LoopbackRequest,
  attempt?: DecisionAttempt,
) => Promise<HostMessage>;

const closing = (id: string): HostMessage => ({
  type: 'error',
  id,
  code: 'unavailable',
  message: 'The host is shutting down.',
});

export function createLoopback(
  incoming: AsyncIterable<unknown>,
  deliver: (message: HostMessage) => Promise<void>,
) {
  const waiting = new Map<string, (message: HostMessage) => void>();
  const attempts = new Map<string, DecisionAttempt>();
  const queue: unknown[] = [];
  let wake: (() => void) | null = null;
  let closed = false;

  const close = () => {
    closed = true;
    wake?.();
    for (const [id, resolve] of waiting) resolve(closing(id));
    waiting.clear();
    attempts.clear();
  };

  const merged: AsyncIterable<unknown> = {
    [Symbol.asyncIterator]() {
      const iterator = incoming[Symbol.asyncIterator]();
      let next: Promise<IteratorResult<unknown>> | null = null;
      return {
        async next(): Promise<IteratorResult<unknown>> {
          while (!closed) {
            if (queue.length) return { done: false, value: queue.shift() };
            next ??= iterator.next();
            const internal = new Promise<null>(resolve => {
              wake = () => resolve(null);
            });
            const item = await Promise.race([next, internal]);
            wake = null;
            if (!item) continue;
            next = null;
            if (item.done) break;
            return item;
          }
          close();
          return { done: true, value: undefined };
        },
        async return(): Promise<IteratorResult<unknown>> {
          close();
          await iterator.return?.();
          return { done: true, value: undefined };
        },
      };
    },
  };

  const submit: LoopbackSubmit = (request, attempt) => {
    const id = randomUUID();
    if (closed) return Promise.resolve(closing(id));
    return new Promise(resolve => {
      waiting.set(id, resolve);
      if (attempt) attempts.set(id, attempt);
      queue.push({ ...request, id });
      wake?.();
    });
  };

  return {
    incoming: merged,
    internal: (id: string | null) => !!id && waiting.has(id),
    decisionAttempt: (id: string) => attempts.get(id),
    submit,
    deliver: (message: HostMessage) => {
      const id = 'id' in message ? message.id : null;
      const resolve = id ? waiting.get(id) : undefined;
      if (!id || !resolve) return deliver(message);
      waiting.delete(id);
      attempts.delete(id);
      resolve(message);
      return Promise.resolve();
    },
  };
}
