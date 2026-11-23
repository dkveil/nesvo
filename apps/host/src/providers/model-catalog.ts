import type { ClaudeStatus, CodexStatus, Provider } from '@nesvo/contracts';
import { inspectClaude, inspectClaudeModels } from './claude';
import { inspectCodex } from './codex';

type Catalog = ClaudeStatus | CodexStatus;
type Entry = { pending: Promise<Catalog>; expiresAt: number };

const cache = new Map<string, Entry>();

export function readProviderModelCatalog(
  provider: Provider,
  signal: AbortSignal,
  environment?: Readonly<Record<string, string>>,
): Promise<Catalog> {
  const key = JSON.stringify([
    provider,
    environment?.CLAUDE_CONFIG_DIR,
    environment?.CODEX_HOME,
  ]);
  const existing = cache.get(key);
  if (existing && existing.expiresAt > Date.now()) return existing.pending;
  const readSignal = AbortSignal.any([signal, AbortSignal.timeout(20_000)]);
  const pending = (
    provider === 'Claude Code'
      ? inspectClaude(readSignal, environment).then(status =>
          inspectClaudeModels(status, readSignal, environment),
        )
      : inspectCodex(readSignal, environment).then(status => ({
          ...status,
          modelsCheckedAt:
            status.status === 'ready' ? new Date().toISOString() : null,
        }))
  )
    .then(status => {
      entry.expiresAt = signal.aborted
        ? 0
        : Date.now() + (status.modelsCheckedAt ? 60_000 : 5_000);
      return status;
    })
    .catch(error => {
      if (cache.get(key) === entry) cache.delete(key);
      throw error;
    });
  const entry = { pending, expiresAt: Infinity };
  cache.delete(key);
  cache.set(key, entry);
  if (cache.size > 32) cache.delete(cache.keys().next().value!);
  return pending;
}
