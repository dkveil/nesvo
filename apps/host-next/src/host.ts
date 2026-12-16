import { HostEvent, type HostHealth } from '@nesvo/contracts-next';
import { openDatabase } from './database/migrations.ts';
import { lockDataDirectory } from './data-directory.ts';
import { hostRouter } from './routing/host-router.ts';
import { createRouter, type DomainRouter } from './routing/router.ts';
import { MALFORMED, type HostTransport } from './transport/transport.ts';
import { HOST_VERSION } from './version.ts';
import { createServices } from './services.ts';

export {
  resolveDataDirectory,
  DataDirectoryOwnedError,
} from './data-directory.ts';
export { NewerDatabaseError } from './database/migrations.ts';
export type { HostTransport } from './transport/transport.ts';

export type RunHostOptions = {
  directory: string;
  transport: HostTransport;
  environment?: NodeJS.ProcessEnv;
  diagnostics?: (message: string) => void;
};

export type RunningHost = {
  done: Promise<void>;
  shutdown: () => Promise<void>;
};

export const startHost = (options: RunHostOptions): RunningHost => {
  const diagnostics =
    options.diagnostics ??
    ((message: string) => process.stderr.write(`${message}\n`));
  const lock = lockDataDirectory(options.directory);
  let opened: ReturnType<typeof openDatabase>;
  try {
    opened = openDatabase(options.directory);
  } catch (error) {
    lock.release();
    throw error;
  }
  const startedAt = new Date().toISOString();
  const emit = (event: HostEvent) =>
    options.transport.send({ type: 'event', event: HostEvent.parse(event) });
  const services = createServices({
    database: opened.database,
    environment: options.environment ?? process.env,
    emit,
    diagnostics,
  });
  const health = (): HostHealth => ({
    status: 'ok',
    version: HOST_VERSION,
    schemaVersion: opened.schemaVersion,
    dataDirectory: options.directory,
    pid: process.pid,
    startedAt,
  });
  const routers: DomainRouter[] = [hostRouter(health), ...services.routers];
  const route = createRouter(routers, diagnostics);
  let stopping: Promise<void> | undefined;
  const shutdown = () =>
    (stopping ??= (async () => {
      await services.shutdown();
      opened.database.close();
      lock.release();
    })());
  const pending = new Set<Promise<void>>();
  const done = (async () => {
    for await (const message of options.transport.incoming) {
      if (stopping) break;
      const work = (async () => {
        const response =
          message === MALFORMED
            ? {
                type: 'response',
                id: null,
                ok: false,
                error: {
                  code: 'invalid_request',
                  message: 'The request is not valid JSON.',
                },
              }
            : await route(message);
        if (!stopping) options.transport.send(response);
      })().catch(error => diagnostics(String(error)));
      pending.add(work);
      void work.finally(() => pending.delete(work));
    }
    await Promise.allSettled([...pending]);
    await shutdown();
  })();
  return { done, shutdown };
};
