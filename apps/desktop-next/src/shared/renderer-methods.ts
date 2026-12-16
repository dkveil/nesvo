import type { MethodName } from '@nesvo/contracts-next';

export const RENDERER_METHODS = [
  'host.health',
  'providers.status',
  'providers.catalog',
  'providers.modes',
  'sessions.list',
  'sessions.create',
  'sessions.get',
  'sessions.send',
  'sessions.stop',
  'view.get',
  'view.select',
  'approvals.decide',
  'settings.get',
  'settings.setFullAccess',
] as const satisfies readonly MethodName[];
export type RendererMethod = (typeof RENDERER_METHODS)[number];
