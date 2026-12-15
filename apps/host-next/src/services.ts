import type { DatabaseSync } from 'node:sqlite';
import type { HostEvent } from '@nesvo/contracts-next';
import { createProviderRegistry } from './providers/registry.ts';
import { providerRouter } from './routing/provider-router.ts';
import type { DomainRouter } from './routing/router.ts';
import { sessionRouter, viewRouter } from './routing/session-router.ts';
import { createSessionService } from './sessions/service.ts';
import { createSessionStore } from './sessions/store.ts';

export type ServiceContext = {
  database: DatabaseSync;
  environment: NodeJS.ProcessEnv;
  emit: (event: HostEvent) => void;
  diagnostics: (message: string) => void;
};

export type Services = {
  routers: DomainRouter[];
  shutdown: () => Promise<void>;
};

export const createServices = (context: ServiceContext): Services => {
  const providers = createProviderRegistry(context.environment);
  const sessions = createSessionService(
    createSessionStore(context.database),
    providers,
    context.emit,
    context.diagnostics,
  );
  return {
    routers: [
      providerRouter(providers),
      sessionRouter(sessions),
      viewRouter(sessions),
    ],
    shutdown: sessions.shutdown,
  };
};
