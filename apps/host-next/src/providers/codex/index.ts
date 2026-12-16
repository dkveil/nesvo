import { tmpdir } from 'node:os';
import { HostRequestError, type SessionMode } from '@nesvo/contracts-next';
import type { ProviderAdapter } from '../adapter.ts';
import { CODEX_BASE_MODES, codexFullAccessSupported } from './policy.ts';
import { codexCatalog, codexExecutable, inspectCodex } from './status.ts';
import { startCodexTurn } from './turn.ts';

const NOT_INSTALLED = 'Codex is not installed.';

export const codexAdapter = (
  environment: NodeJS.ProcessEnv,
): ProviderAdapter => {
  const modes = async (): Promise<SessionMode[]> => {
    const executable = codexExecutable(environment);
    if (!executable)
      throw new HostRequestError('provider_unavailable', NOT_INSTALLED);
    return (await codexFullAccessSupported(executable, environment, tmpdir()))
      ? [...CODEX_BASE_MODES, 'full-access']
      : [...CODEX_BASE_MODES];
  };
  return {
    id: 'codex',
    status: () => inspectCodex(environment),
    catalog: async () => {
      const catalog = await codexCatalog(environment);
      return { ...catalog, modes: await modes() };
    },
    modes,
    newThreadId: () => null,
    startTurn: (input, onEvent) => {
      const executable = codexExecutable(environment);
      if (!executable)
        throw new HostRequestError('provider_unavailable', NOT_INSTALLED);
      return startCodexTurn(executable, environment, input, onEvent);
    },
  };
};
