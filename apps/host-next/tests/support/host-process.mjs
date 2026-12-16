import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const hostEntry = resolve(here, '../../src/main.ts');
export const fixtures = resolve(here, '../fixtures');

const hostsByState = new Map();

const stopTree = host => {
  if (process.platform === 'win32' && host.child.exitCode === null)
    spawnSync('taskkill', ['/PID', String(host.child.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
  return host.stop('SIGKILL');
};

const removeRoot = async (root, environment) => {
  const key = environment.NESVO_NEXT_FIXTURE_STATE;
  const hosts = [...(hostsByState.get(key) ?? [])];
  hostsByState.delete(key);
  await Promise.all(hosts.map(stopTree));
  const remove = () =>
    rmSync(root, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    });
  try {
    remove();
  } catch (error) {
    if (process.platform !== 'win32') throw error;
    process.once('exit', () => {
      try {
        remove();
      } catch {}
    });
  }
};

export const temporaryEnvironment = t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'nesvo-next-test-')));
  const home = join(root, 'home');
  const data = join(root, 'data');
  const workspace = join(root, 'workspace');
  for (const directory of [home, data, workspace])
    mkdirSync(directory, { recursive: true });
  const environment = {
    PATH: process.env.PATH ?? '',
    HOME: home,
    USERPROFILE: home,
    NESVO_NEXT_DATA_DIR: data,
    NESVO_NEXT_CLAUDE_EXECUTABLE: join(fixtures, 'claude.mjs'),
    NESVO_NEXT_CODEX_EXECUTABLE: join(fixtures, 'codex.mjs'),
    CLAUDE_CONFIG_DIR: join(home, '.claude'),
    CODEX_HOME: join(home, '.codex'),
    NESVO_NEXT_FIXTURE_STATE: join(root, 'fixture-state'),
    NODE_NO_WARNINGS: '1',
  };
  mkdirSync(environment.NESVO_NEXT_FIXTURE_STATE, { recursive: true });
  hostsByState.set(environment.NESVO_NEXT_FIXTURE_STATE, new Set());
  t?.after(() => removeRoot(root, environment));
  return { root, home, data, workspace, environment };
};

export const startHost = (environment, t, options = {}) => {
  const { executable = process.execPath, ...spawnOptions } = options;
  const child = spawn(executable, [hostEntry], {
    env: environment,
    stdio: ['pipe', 'pipe', 'pipe'],
    ...spawnOptions,
  });
  const pending = new Map();
  const events = [];
  const waiters = [];
  let stderr = '';
  let nextId = 0;
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => {
    stderr += chunk;
  });
  const lines = createInterface({ input: child.stdout });
  lines.on('line', line => {
    const message = JSON.parse(line);
    if (message.type === 'event') {
      events.push(message.event);
      for (const waiter of [...waiters])
        if (waiter.match(message.event)) {
          waiters.splice(waiters.indexOf(waiter), 1);
          waiter.resolve(message.event);
        }
      return;
    }
    const entry = pending.get(message.id);
    if (entry) {
      pending.delete(message.id);
      entry(message);
    } else events.push({ type: 'unmatched-response', message });
  });
  const exited = once(child, 'exit').then(([code, signal]) => ({
    code,
    signal,
  }));
  const host = {
    child,
    events,
    get stderr() {
      return stderr;
    },
    exited,
    raw: line => child.stdin.write(`${line}\n`),
    send: (method, params) =>
      new Promise(resolvePromise => {
        const id = `r${++nextId}`;
        pending.set(id, resolvePromise);
        child.stdin.write(
          `${JSON.stringify({ type: 'request', id, method, params })}\n`,
        );
      }),
    request: async (method, params) => {
      const response = await host.send(method, params);
      if (!response.ok)
        throw Object.assign(new Error(response.error.message), {
          code: response.error.code,
        });
      return response.result;
    },
    waitFor: (match, timeout = 10_000) => {
      const found = events.find(match);
      if (found) return Promise.resolve(found);
      return new Promise((resolvePromise, reject) => {
        const timer = setTimeout(() => {
          waiters.splice(waiters.indexOf(waiter), 1);
          reject(new Error('Timed out waiting for a host event'));
        }, timeout);
        const waiter = {
          match,
          resolve: event => {
            clearTimeout(timer);
            resolvePromise(event);
          },
        };
        waiters.push(waiter);
      });
    },
    ready: async () => {
      while (!stderr.includes('nesvo-next host ready')) {
        if (child.exitCode !== null)
          throw new Error(`Host exited early: ${stderr}`);
        await new Promise(r => setTimeout(r, 20));
      }
      return host;
    },
    stop: async (signal = 'SIGTERM') => {
      if (child.exitCode !== null || child.signalCode !== null) return exited;
      if (process.platform === 'win32' && signal === 'SIGTERM')
        child.stdin.end();
      else child.kill(signal);
      return exited;
    },
  };
  hostsByState.get(environment.NESVO_NEXT_FIXTURE_STATE)?.add(host);
  t?.after(() => host.stop('SIGKILL'));
  return host;
};
