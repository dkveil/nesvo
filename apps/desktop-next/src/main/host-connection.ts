import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { utilityProcess, type UtilityProcess } from 'electron';
import {
  EventEnvelope,
  HostRequestError,
  ResponseEnvelope,
  methods,
  type HostEvent,
  type MethodName,
  type MethodParams,
  type MethodResult,
} from '@nesvo/contracts-next';
import type { ConnectionState } from '../shared/connection.ts';

const HEALTH_TIMEOUT_MS = 10_000;
const REQUEST_TIMEOUT_MS = 30_000;

type Pending = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
};

export type HostConnection = ReturnType<typeof createHostConnection>;

export const createHostConnection = (options: {
  entry: string;
  environment: NodeJS.ProcessEnv;
  onState: (state: ConnectionState) => void;
  onEvent: (event: HostEvent) => void;
}) => {
  let child: UtilityProcess | null = null;
  let state: ConnectionState = { status: 'starting' };
  const pending = new Map<string, Pending>();
  const setState = (next: ConnectionState) => {
    state = next;
    options.onState(next);
  };
  const rejectAll = (message: string) => {
    for (const [id, entry] of pending) {
      clearTimeout(entry.timer);
      entry.reject(new HostRequestError('host_unavailable', message));
      pending.delete(id);
    }
  };
  const receive = (message: unknown) => {
    const event = EventEnvelope.safeParse(message);
    if (event.success) return options.onEvent(event.data.event);
    const response = ResponseEnvelope.safeParse(message);
    if (!response.success || response.data.id === null) return;
    const entry = pending.get(response.data.id);
    if (!entry) return;
    pending.delete(response.data.id);
    clearTimeout(entry.timer);
    if (response.data.ok) entry.resolve(response.data.result);
    else
      entry.reject(
        new HostRequestError(
          response.data.error.code,
          response.data.error.message,
        ),
      );
  };
  const request = async <M extends MethodName>(
    method: M,
    params: MethodParams<M>,
    timeout = REQUEST_TIMEOUT_MS,
  ): Promise<MethodResult<M>> => {
    const process = child;
    if (!process || state.status === 'unavailable')
      throw new HostRequestError(
        'host_unavailable',
        'The Nesvo Next host is not running.',
      );
    const validated = methods[method].params.parse(params);
    const id = randomUUID();
    const result = await new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(
          new HostRequestError(
            'host_unavailable',
            'The host did not answer in time.',
          ),
        );
      }, timeout);
      pending.set(id, { resolve, reject, timer });
      process.postMessage({ type: 'request', id, method, params: validated });
    });
    return methods[method].result.parse(result) as MethodResult<M>;
  };
  const start = () => {
    if (child) return;
    setState({ status: 'starting' });
    let stderr = '';
    const forked = utilityProcess.fork(options.entry, [], {
      serviceName: 'Nesvo Next Host',
      env: options.environment,
      stdio: 'pipe',
    });
    child = forked;
    forked.stderr?.setEncoding('utf8');
    forked.stderr?.on('data', (chunk: string) => {
      stderr = `${stderr}${chunk}`.slice(-4000);
    });
    forked.on('message', receive);
    forked.once('exit', code => {
      if (child === forked) child = null;
      const detail = stderr.trim().split('\n').filter(Boolean).at(-1);
      rejectAll('The Nesvo Next host stopped.');
      setState({
        status: 'unavailable',
        reason:
          detail ?? `The Nesvo Next host stopped unexpectedly (exit ${code}).`,
      });
    });
    void request('host.health', {}, HEALTH_TIMEOUT_MS).then(
      health => {
        if (child === forked) setState({ status: 'connected', health });
      },
      (error: Error) => {
        if (child !== forked || state.status === 'unavailable') return;
        setState({ status: 'unavailable', reason: error.message });
        forked.kill();
      },
    );
  };
  const stop = async () => {
    const running = child;
    if (!running) return;
    const exited = new Promise<void>(resolve =>
      running.once('exit', () => resolve()),
    );
    running.kill();
    await Promise.race([
      exited,
      new Promise(resolve => setTimeout(resolve, 5000)),
    ]);
  };
  return {
    start,
    stop,
    retry: async () => {
      await stop();
      child = null;
      start();
    },
    request,
    state: () => state,
  };
};

export const hostEntryPath = (directory: string) =>
  join(directory, 'host-entry.js');
