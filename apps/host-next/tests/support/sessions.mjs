import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const TERMINAL = new Set([
  'completed',
  'stopped',
  'failed',
  'interrupted',
]);

export const waitUntil = async (
  check,
  timeout = 10_000,
  label = 'condition',
) => {
  const deadline = Date.now() + timeout;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > deadline)
      throw new Error(`Timed out waiting for ${label}`);
    await new Promise(resolve => setTimeout(resolve, 25));
  }
};

export const waitForStatus = (host, sessionId, statuses, timeout) =>
  waitUntil(
    async () => {
      const result = await host.request('sessions.get', { sessionId });
      return [statuses].flat().includes(result.session.status) ? result : null;
    },
    timeout,
    `session ${sessionId} to reach ${statuses}`,
  );

export const waitForSettled = (host, sessionId, timeout) =>
  waitForStatus(host, sessionId, [...TERMINAL], timeout);

export const runs = environment => {
  const file = join(environment.NESVO_NEXT_FIXTURE_STATE, 'runs.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line));
};

export const holdInfo = (environment, provider) => {
  const file = join(
    environment.NESVO_NEXT_FIXTURE_STATE,
    `${provider}-hold.json`,
  );
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
};

export const alive = pid => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

export const DEFAULT_MODELS = { claude: 'default', codex: 'fixture-codex' };

export const createSession = (host, folder, provider, text, extra = {}) =>
  host.request('sessions.create', {
    provider,
    model: DEFAULT_MODELS[provider],
    effort: null,
    folder,
    text,
    ...extra,
  });

export const kinds = messages => messages.map(message => message.kind);
