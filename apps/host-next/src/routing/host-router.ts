import type { HostHealth } from '@nesvo/contracts-next';
import type { DomainRouter } from './router.ts';

export const hostRouter = (health: () => HostHealth): DomainRouter => ({
  domain: 'host',
  handlers: {
    'host.health': async () => health(),
  },
});
