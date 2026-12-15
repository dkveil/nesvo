import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { _electron as electron } from 'playwright';

export const root = resolve(import.meta.dirname, '..');
const desktop = join(root, 'apps/desktop-next');
const fixtures = join(root, 'apps/host-next/tests/fixtures');
export const electronPath = createRequire(join(desktop, 'package.json'))(
  'electron',
);

export const ensureDisplay = () => {
  if (process.platform !== 'linux' || process.env.DISPLAY) return false;
  const result = spawnSync(
    'xvfb-run',
    [
      '-a',
      '--server-args=-screen 0 1440x900x24',
      process.execPath,
      ...process.argv.slice(1),
    ],
    { stdio: 'inherit' },
  );
  process.exit(result.status ?? 1);
};

export const temporaryProfile = () => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'nesvo-next-smoke-')));
  const home = join(base, 'home');
  const data = join(base, 'data');
  const workspace = join(base, 'workspace');
  const state = join(base, 'fixture-state');
  for (const directory of [home, data, workspace, state])
    mkdirSync(directory, { recursive: true });
  const environment = {
    PATH: process.env.PATH ?? '',
    DISPLAY: process.env.DISPLAY ?? '',
    XAUTHORITY: process.env.XAUTHORITY ?? '',
    HOME: home,
    XDG_CONFIG_HOME: join(home, '.config'),
    NESVO_NEXT_DATA_DIR: data,
    NESVO_NEXT_SMOKE: '1',
    NESVO_NEXT_CLAUDE_EXECUTABLE: join(fixtures, 'claude.mjs'),
    NESVO_NEXT_CODEX_EXECUTABLE: join(fixtures, 'codex.mjs'),
    NESVO_NEXT_FIXTURE_STATE: state,
    CLAUDE_CONFIG_DIR: join(home, '.claude'),
    CODEX_HOME: join(home, '.codex'),
  };
  return {
    base,
    home,
    data,
    workspace,
    environment,
    remove: () => rmSync(base, { recursive: true, force: true }),
  };
};

export const launch = async (environment, extra = {}) => {
  const app = await electron.launch({
    executablePath: electronPath,
    args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), desktop],
    env: { ...environment, ...extra },
    timeout: 30_000,
  });
  const page = await app.firstWindow();
  await page.setViewportSize({ width: 1280, height: 820 });
  return { app, page };
};

export const startStandaloneHost = environment => {
  const child = spawn(
    process.execPath,
    [join(root, 'apps/host-next/src/main.ts')],
    {
      env: { ...environment, NODE_NO_WARNINGS: '1' },
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => {
    stderr += chunk;
  });
  return {
    ready: async () => {
      for (let index = 0; index < 200; index += 1) {
        if (stderr.includes('nesvo-next host ready')) return;
        await delay(25);
      }
      throw new Error(`The standalone host did not start: ${stderr}`);
    },
    stop: async () => {
      if (child.exitCode !== null || child.signalCode !== null) return;
      const exited = new Promise(done => child.once('exit', done));
      child.stdin.end();
      child.kill('SIGTERM');
      await exited;
    },
  };
};

export const step = async (name, work) => {
  const started = Date.now();
  await work();
  console.log(`ok - ${name} (${Date.now() - started} ms)`);
};
