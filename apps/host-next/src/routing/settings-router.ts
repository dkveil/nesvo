import type { FullAccess } from '../sessions/full-access.ts';
import type { DomainRouter } from './router.ts';

export const settingsRouter = (
  fullAccess: FullAccess,
  onFullAccessDisabled: () => Promise<void>,
): DomainRouter => ({
  domain: 'settings',
  handlers: {
    'settings.get': async () => ({ fullAccessEnabled: fullAccess.enabled() }),
    'settings.setFullAccess': async ({ enabled }) => {
      fullAccess.setEnabled(enabled);
      if (!enabled) await onFullAccessDisabled();
      return { fullAccessEnabled: fullAccess.enabled() };
    },
  },
});
