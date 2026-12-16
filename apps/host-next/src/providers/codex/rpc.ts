import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { z } from 'zod';
import type { Executable } from '../executable.ts';
import { spawnProvider, terminate } from '../executable.ts';
import { captureStderr, readJsonLines } from '../process-io.ts';
import { HOST_VERSION } from '../../version.ts';

export class CodexRpcError extends Error {
  readonly code: number | null;

  constructor(message: string, code: number | null) {
    super(message);
    this.name = 'CodexRpcError';
    this.code = code;
  }
}

export class CodexDisconnectedError extends Error {
  constructor(code: number | null, signal: string | null) {
    super(
      `Codex app-server closed before the operation completed (${signal ?? `exit ${code}`}).`,
    );
    this.name = 'CodexDisconnectedError';
  }
}

const Incoming = z
  .object({
    id: z.union([z.number(), z.string()]).optional(),
    method: z.string().optional(),
    params: z.unknown().optional(),
    result: z.unknown().optional(),
    error: z
      .object({ code: z.number().optional(), message: z.string().optional() })
      .loose()
      .optional(),
  })
  .loose();

export type Notification = { method: string; params: unknown };

export type RpcId = number | string;

export type ServerRequest = { id: RpcId; method: string; params: unknown };

export type CodexPeer = {
  request: (
    method: string,
    params: unknown,
    timeoutMs?: number,
  ) => Promise<Record<string, unknown>>;
  notify: (method: string, params?: unknown) => void;
  respond: (id: RpcId, result: unknown) => void;
  close: () => Promise<void>;
  closed: Promise<{ code: number | null; signal: string | null }>;
  stderr: () => string;
  child: ChildProcessWithoutNullStreams;
};

export const APP_SERVER_ARGS = ['app-server', '--listen', 'stdio://'];

export const openPeer = (
  executable: Executable,
  environment: NodeJS.ProcessEnv,
  cwd: string,
  onNotification: (notification: Notification) => void,
  onRequest: (request: ServerRequest) => boolean = () => false,
): CodexPeer => {
  const child = spawnProvider(executable, APP_SERVER_ARGS, {
    cwd,
    environment,
  });
  const stderr = captureStderr(child);
  const pending = new Map<
    number,
    {
      resolve: (value: Record<string, unknown>) => void;
      reject: (error: Error) => void;
    }
  >();
  let nextId = 0;
  let failure: Error | null = null;
  const failAll = (error: Error) => {
    failure ??= error;
    for (const entry of pending.values()) entry.reject(error);
    pending.clear();
  };
  const write = (message: unknown) => {
    if (child.stdin.writable) child.stdin.write(`${JSON.stringify(message)}\n`);
  };
  child.stdin.on('error', () => {});
  const closed = new Promise<{ code: number | null; signal: string | null }>(
    resolve => {
      child.once('close', (code, signal) => {
        failAll(new CodexDisconnectedError(code, signal));
        resolve({ code, signal });
      });
    },
  );
  child.once('error', error => failAll(error));
  readJsonLines(
    child,
    raw => {
      const message = Incoming.safeParse(raw);
      if (!message.success) return;
      const { id, method } = message.data;
      if (method && id !== undefined) {
        if (onRequest({ id, method, params: message.data.params })) return;
        write({
          id,
          error: {
            code: -32601,
            message: 'Nesvo Next does not handle this request.',
          },
        });
        onNotification({
          method: `request:${method}`,
          params: message.data.params,
        });
        return;
      }
      if (method)
        return onNotification({ method, params: message.data.params });
      if (typeof id !== 'number') return;
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (message.data.error)
        return entry.reject(
          new CodexRpcError(
            message.data.error.message ?? 'Codex refused the request.',
            message.data.error.code ?? null,
          ),
        );
      const result = message.data.result;
      if (
        typeof result !== 'object' ||
        result === null ||
        Array.isArray(result)
      )
        return entry.reject(
          new CodexRpcError('Codex returned an unsupported response.', null),
        );
      entry.resolve(result as Record<string, unknown>);
    },
    reason => failAll(new Error(reason)),
  );
  return {
    child,
    stderr,
    closed,
    request: (method, params, timeoutMs = 10_000) => {
      if (failure) return Promise.reject(failure);
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`Codex did not answer ${method} in time.`));
        }, timeoutMs);
        pending.set(id, {
          resolve: value => {
            clearTimeout(timer);
            resolve(value);
          },
          reject: error => {
            clearTimeout(timer);
            reject(error);
          },
        });
        write({ id, method, params });
      });
    },
    notify: (method, params) =>
      write(params === undefined ? { method } : { method, params }),
    respond: (id, result) => write({ id, result }),
    close: async () => {
      child.stdin.end();
      await terminate(child, 300);
    },
  };
};

export const initializePeer = async (peer: CodexPeer): Promise<string> => {
  const result = await peer.request('initialize', {
    clientInfo: { name: 'nesvo', title: 'Nesvo Next', version: HOST_VERSION },
    capabilities: { experimentalApi: false },
  });
  peer.notify('initialized');
  return typeof result.userAgent === 'string' ? result.userAgent : '';
};
