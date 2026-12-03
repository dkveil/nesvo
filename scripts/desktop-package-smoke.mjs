import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
  chmod,
  mkdtemp,
  mkdir,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { checkCommandAudit } from './check-command-audit.mjs';

assert.ok(
  process.env.NESVO_PACKAGED_EXECUTABLE,
  'Set NESVO_PACKAGED_EXECUTABLE.',
);
const executable = resolve(process.env.NESVO_PACKAGED_EXECUTABLE);
const directory = await realpath(
  await mkdtemp(join(tmpdir(), 'nesvo-package-')),
);
const posix = process.platform !== 'win32';
const fixtureTools = join(directory, 'shell-tools');
const fixtureShell = join(directory, 'fixture-shell');
const launchEnvironment = posix
  ? {
      HOME: process.env.HOME,
      USER: process.env.USER,
      LOGNAME: process.env.LOGNAME,
      PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
      SHELL: fixtureShell,
      TMPDIR: process.env.TMPDIR,
      ...Object.fromEntries(
        ['DISPLAY', 'XAUTHORITY', 'WAYLAND_DISPLAY', 'XDG_RUNTIME_DIR']
          .filter(name => process.env[name])
          .map(name => [name, process.env[name]]),
      ),
    }
  : process.env;
const env = {
  ...launchEnvironment,
  NESVO_DATA_DIR: directory,
  NESVO_TEST_MODE: '1',
  NESVO_TEST_COMMAND_LOG: join(directory, 'commands.jsonl'),
  NESVO_WORKFLOWS_HOME: join(directory, 'workflows-home'),
  NESVO_SMOKE_TEST: '1',
  NESVO_CLAUDE_EXECUTABLE: resolve('apps/host/tests/claude-fixture.mjs'),
  NESVO_CODEX_EXECUTABLE: resolve('apps/host/tests/codex-fixture.mjs'),
  CLAUDE_CONFIG_DIR: join(directory, 'claude'),
  CODEX_HOME: join(directory, 'codex'),
  NESVO_TEST_SKILLS_HOME: join(directory, 'skills'),
};
delete env.ELECTRON_RUN_AS_NODE;
delete env.NESVO_TEST_PID_FILE;

let child;
let exited;
let browser;
let stderr = '';
try {
  await mkdir(env.CLAUDE_CONFIG_DIR);
  await mkdir(env.CODEX_HOME);
  if (posix) {
    await mkdir(fixtureTools);
    await writeFile(
      join(fixtureTools, 'nesvo-package-tool'),
      '#!/bin/sh\necho package tool\n',
    );
    await chmod(join(fixtureTools, 'nesvo-package-tool'), 0o755);
    await writeFile(
      fixtureShell,
      `#!/bin/sh\nPATH='${fixtureTools}:/usr/bin:/bin'\nPACKAGE_FIXTURE=1\nexport PATH PACKAGE_FIXTURE\nexec /bin/sh -c "$4"\n`,
    );
    await chmod(fixtureShell, 0o755);
  }
  const node = spawnSync(executable, ['-p', 'process.versions.electron'], {
    env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 10_000,
  });
  assert.ifError(node.error);
  assert.equal(node.status, 0, node.stderr);
  assert.match(node.stdout.trim(), /^\d+\.\d+\.\d+/);

  child = spawn(
    executable,
    process.platform === 'linux'
      ? ['--no-sandbox', '--remote-debugging-port=0']
      : ['--remote-debugging-port=0'],
    {
      env,
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
    },
  );
  let failure;
  exited = new Promise(resolve => {
    child.once('error', error => {
      failure = error;
      resolve(null);
    });
    child.once('exit', (code, signal) => {
      failure = new Error(`Nesvo exited (${code ?? signal}).`);
      resolve(code);
    });
  });
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => {
    stderr = (stderr + chunk).slice(-8000);
  });
  let endpoint;
  const deadline = Date.now() + 20_000;
  while (!endpoint && Date.now() < deadline) {
    if (failure) throw failure;
    endpoint = /DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/\S+)/.exec(
      stderr,
    )?.[1];
    if (!endpoint) await delay(50);
  }
  assert.ok(
    endpoint,
    'The packaged renderer did not expose its test endpoint.',
  );
  browser = await chromium.connectOverCDP(endpoint, { timeout: 10_000 });
  const context = browser.contexts()[0];
  const renderer = /^file:\/\/.*\/app\.asar\/dist\/renderer\/index\.html$/;
  const readyBy = Date.now() + 30_000;
  let page;
  while (!page && Date.now() < readyBy) {
    if (failure) throw failure;
    page = context.pages().find(candidate => renderer.test(candidate.url()));
    if (!page) await delay(50);
  }
  assert.ok(page, 'The packaged renderer did not load its application page.');
  await page.waitForFunction(
    () => window.nesvo && document.querySelector('#root')?.childElementCount,
    undefined,
    { timeout: Math.max(1, readyBy - Date.now()) },
  );
  assert.equal(await page.title(), 'Nesvo');
  await page.waitForFunction(
    async () =>
      (await window.nesvo.listComputers()).some(
        computer => computer.id === 'local' && computer.status === 'connected',
      ),
    undefined,
    { timeout: Math.max(1, readyBy - Date.now()) },
  );
  const environment = await page.evaluate(() =>
    window.nesvo.configuration.terminalEnvironmentDiagnostics(
      { refresh: false },
      'local',
    ),
  );
  if (posix) {
    assert.equal(
      environment.source,
      'login-shell',
      JSON.stringify(environment.attempts),
    );
    assert.equal(environment.shell, fixtureShell);
    assert.ok(environment.variableNames.includes('PACKAGE_FIXTURE'));
    assert.ok(
      environment.pathEntries.some(entry => entry.directory === fixtureTools),
      JSON.stringify(environment.pathEntries),
    );
  } else
    assert.ok(
      ['registry', 'login-shell', 'powershell-profile'].includes(
        environment.source,
      ),
      environment.source,
    );
  const health = await page.evaluate(() => window.nesvo.health());
  assert.equal(health.status, 'ready');
  assert.equal(health.protocolVersion, 1);
  assert.equal(
    await page.evaluate(
      async () => (await window.nesvo.updates.status()).phase,
    ),
    'disabled',
  );
  await page.close();
  const code = await Promise.race([
    exited,
    delay(10_000, 'timeout', { ref: false }),
  ]);
  assert.equal(code, 0, 'The packaged app did not exit cleanly.');
  await checkCommandAudit(env.NESVO_TEST_COMMAND_LOG);
  console.log(
    `Packaged Nesvo started and stopped on ${process.platform}; terminal environment from ${environment.source}.`,
  );
} catch (error) {
  if (stderr) console.error(stderr.trim());
  const log = await readFile(join(directory, 'logs', 'main.log'), 'utf8').catch(
    () => '',
  );
  if (log) console.error(log.trim().split(/\r?\n/).slice(-8).join('\n'));
  throw error;
} finally {
  await browser?.close();
  if (child && child.exitCode === null && child.signalCode === null)
    child.kill();
  await exited;
  await rm(directory, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 100,
  });
}
