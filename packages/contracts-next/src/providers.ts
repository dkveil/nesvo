import { z } from 'zod';
import { SessionMode } from './modes.ts';

export const ProviderId = z.enum(['claude', 'codex']);
export type ProviderId = z.infer<typeof ProviderId>;

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
};

export const ProviderState = z.enum([
  'ready',
  'not-installed',
  'signed-out',
  'unavailable',
]);
export type ProviderState = z.infer<typeof ProviderState>;

export const ProviderStatus = z.object({
  provider: ProviderId,
  state: ProviderState,
  installed: z.boolean(),
  version: z.string().nullable(),
  signedIn: z.boolean().nullable(),
  detail: z.string().nullable(),
  checkedAt: z.string(),
});
export type ProviderStatus = z.infer<typeof ProviderStatus>;

export const EffortOption = z.object({
  id: z.string().min(1).max(64),
  label: z.string(),
});
export type EffortOption = z.infer<typeof EffortOption>;

export const ModelOption = z.object({
  id: z.string().min(1).max(200),
  label: z.string(),
  isDefault: z.boolean(),
  efforts: z.array(EffortOption),
  defaultEffort: z.string().nullable(),
});
export type ModelOption = z.infer<typeof ModelOption>;

export const ModelCatalog = z.object({
  provider: ProviderId,
  models: z.array(ModelOption).min(1),
  defaultModel: z.string(),
  modes: z.array(SessionMode).min(1),
});
export type ModelCatalog = z.infer<typeof ModelCatalog>;

export const providerMethods = {
  'providers.status': {
    params: z.object({}).strict(),
    result: z.object({ providers: z.array(ProviderStatus) }),
  },
  'providers.catalog': {
    params: z.object({ provider: ProviderId }).strict(),
    result: ModelCatalog,
  },
  'providers.modes': {
    params: z.object({ provider: ProviderId }).strict(),
    result: z.object({
      provider: ProviderId,
      modes: z.array(SessionMode).min(1),
    }),
  },
} as const;
