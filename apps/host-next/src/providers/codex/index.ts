import { HostRequestError } from '@nesvo/contracts-next';
import type { ProviderAdapter } from '../adapter.ts';
import { codexCatalog, codexExecutable, inspectCodex } from './status.ts';
import { startCodexTurn } from './turn.ts';

export const codexAdapter = (
  environment: NodeJS.ProcessEnv,
): ProviderAdapter => ({
  id: 'codex',
  status: () => inspectCodex(environment),
  catalog: () => codexCatalog(environment),
  newThreadId: () => null,
  startTurn: (input, onEvent) => {
    const executable = codexExecutable(environment);
    if (!executable)
      throw new HostRequestError(
        'provider_unavailable',
        'Codex is not installed.',
      );
    return startCodexTurn(executable, environment, input, onEvent);
  },
});
