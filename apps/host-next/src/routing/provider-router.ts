import type { ProviderRegistry } from '../providers/registry.ts';
import type { DomainRouter } from './router.ts';

export const providerRouter = (providers: ProviderRegistry): DomainRouter => ({
  domain: 'providers',
  handlers: {
    'providers.status': async () => ({
      providers: await Promise.all([
        providers.claude.status(),
        providers.codex.status(),
      ]),
    }),
    'providers.catalog': async ({ provider }) => providers[provider].catalog(),
  },
});
