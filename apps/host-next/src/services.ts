import type { DatabaseSync } from 'node:sqlite';
import type { HostEvent } from '@nesvo/contracts-next';
import type { DomainRouter } from './routing/router.ts';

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

export const createServices = (context: ServiceContext): Services => ({
  ...(context.database ? {} : {}),
  routers: [],
  shutdown: async () => {},
});
