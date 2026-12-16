import type { DatabaseSync } from 'node:sqlite';
import type { HostEvent } from '@nesvo/contracts-next';
import { createProviderRegistry } from './providers/registry.ts';
import { approvalRouter } from './routing/approval-router.ts';
import { providerRouter } from './routing/provider-router.ts';
import type { DomainRouter } from './routing/router.ts';
import { sessionRouter, viewRouter } from './routing/session-router.ts';
import { settingsRouter } from './routing/settings-router.ts';
import { createApprovalService } from './sessions/approval-service.ts';
import { createApprovalStore } from './sessions/approval-store.ts';
import { createFullAccess } from './sessions/full-access.ts';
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
  const store = createSessionStore(context.database);
  const approvals = createApprovalStore(context.database, store);
  const fullAccess = createFullAccess(context.database);
  const sessions = createSessionService(
    store,
    approvals,
    fullAccess,
    providers,
    context.emit,
    context.diagnostics,
  );
  return {
    routers: [
      providerRouter(providers),
      sessionRouter(sessions),
      viewRouter(sessions),
      approvalRouter(createApprovalService(store, approvals, sessions.runner)),
      settingsRouter(fullAccess, sessions.stopFullAccessTurns),
    ],
    shutdown: sessions.shutdown,
  };
};
