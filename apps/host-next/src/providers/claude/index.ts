import { randomUUID } from 'node:crypto';
import { HostRequestError } from '@nesvo/contracts-next';
import type { ProviderAdapter } from '../adapter.ts';
import { claudeCapabilities, type ClaudeCapabilities } from './modes.ts';
import { claudeCatalog, claudeExecutable, inspectClaude } from './status.ts';
import { startClaudeTurn } from './turn.ts';

export const claudeAdapter = (
  environment: NodeJS.ProcessEnv,
): ProviderAdapter => {
  let capabilities: ClaudeCapabilities | null = null;
  const remember = (help: string) => {
    capabilities = claudeCapabilities(help);
    return capabilities;
  };
  return {
    id: 'claude',
    status: async () => (await inspectClaude(environment)).status,
    catalog: async () => {
      const { catalog, help } = await claudeCatalog(environment);
      return { ...catalog, modes: remember(help).modes };
    },
    modes: async () => {
      const { status, help } = await inspectClaude(environment);
      if (status.state !== 'ready')
        throw new HostRequestError(
          'provider_unavailable',
          status.detail ?? 'Claude Code is not available.',
        );
      return remember(help).modes;
    },
    newThreadId: () => randomUUID(),
    startTurn: (input, onEvent) => {
      const executable = claudeExecutable(environment);
      if (!executable)
        throw new HostRequestError(
          'provider_unavailable',
          'Claude Code is not installed.',
        );
      return startClaudeTurn(
        executable,
        environment,
        input,
        capabilities,
        onEvent,
      );
    },
  };
};
