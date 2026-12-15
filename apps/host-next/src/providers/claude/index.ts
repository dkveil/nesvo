import { randomUUID } from 'node:crypto';
import { HostRequestError } from '@nesvo/contracts-next';
import type { ProviderAdapter } from '../adapter.ts';
import { claudeCatalog, claudeExecutable, inspectClaude } from './status.ts';
import { startClaudeTurn } from './turn.ts';

export const claudeAdapter = (
  environment: NodeJS.ProcessEnv,
): ProviderAdapter => ({
  id: 'claude',
  status: async () => (await inspectClaude(environment)).status,
  catalog: () => claudeCatalog(environment),
  newThreadId: () => randomUUID(),
  startTurn: (input, onEvent) => {
    const executable = claudeExecutable(environment);
    if (!executable)
      throw new HostRequestError(
        'provider_unavailable',
        'Claude Code is not installed.',
      );
    return startClaudeTurn(executable, environment, input, onEvent);
  },
});
