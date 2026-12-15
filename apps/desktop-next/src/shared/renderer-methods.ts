import type { MethodName } from '@nesvo/contracts-next';

export const RENDERER_METHODS = [
  'host.health',
] as const satisfies readonly MethodName[];
export type RendererMethod = (typeof RENDERER_METHODS)[number];
