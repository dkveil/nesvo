import type { ProviderId } from '@nesvo/contracts-next';
import type { ProviderAdapter } from './adapter.ts';
import { claudeAdapter } from './claude/index.ts';
import { codexAdapter } from './codex/index.ts';

export type ProviderRegistry = Record<ProviderId, ProviderAdapter>;

export const createProviderRegistry = (
  environment: NodeJS.ProcessEnv,
): ProviderRegistry => ({
  claude: claudeAdapter(environment),
  codex: codexAdapter(environment),
});
