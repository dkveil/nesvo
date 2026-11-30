import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { _electron as electron } from 'playwright';

const directory = await realpath(
  await mkdtemp(join(tmpdir(), 'nesvo-maturity-smoke-')),
);
const screenshots = process.env.NESVO_MATURITY_SCREENSHOTS;
const project = join(directory, 'project');
const requireDesktop = createRequire(resolve('apps/desktop/package.json'));
const cliPath = resolve('apps/host/dist/cli.js');
const env = {
  ...process.env,
  NESVO_TEST_MODE: '1',
  NESVO_SMOKE_TEST: '1',
  NESVO_DATA_DIR: join(directory, 'data'),
  NESVO_WORKFLOWS_HOME: join(directory, 'workflows'),
  NESVO_TEST_SKILLS_HOME: join(directory, 'skills'),
  NESVO_TEST_PID_FILE: join(directory, 'processes.json'),
  NESVO_CLAUDE_EXECUTABLE: resolve('apps/host/tests/claude-fixture.mjs'),
  NESVO_CODEX_EXECUTABLE: resolve('apps/host/tests/codex-fixture.mjs'),
  NESVO_FIXTURE_PID_FILE: join(directory, 'claude.json'),
  NESVO_CODEX_FIXTURE_PID_FILE: join(directory, 'codex.json'),
  NESVO_CODEX_FIXTURE_STATE_DIR: join(directory, 'codex-state'),
  CLAUDE_CONFIG_DIR: join(directory, 'claude-config'),
  CODEX_HOME: join(directory, 'codex-config'),
  T3CODE_HOME: join(directory, 'empty-t3'),
  NESVO_TEST_AGENT_DECK_ROOT: join(directory, 'empty-agent-deck'),
};
delete env.ELECTRON_RUN_AS_NODE;

let application;
let page;
const failures = [];

const capture = async name => {
  if (!screenshots) return;
  await application.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setContentSize(1280, 800),
  );
  await page.waitForFunction(() => innerWidth === 1280 && innerHeight === 800);
  const grab = () =>
    application.evaluate(async ({ BrowserWindow }) =>
      (
        await BrowserWindow.getAllWindows()[0].webContents.capturePage(
          undefined,
          { stayHidden: true, stayAwake: true },
        )
      )
        .toPNG()
        .toString('base64'),
    );
  await grab();
  await delay(350);
  const image = await grab();
  await writeFile(
    join(screenshots, `maturity-${name}.png`),
    Buffer.from(image, 'base64'),
  );
};
const connected = () =>
  page.waitForFunction(
    async () =>
      !!window.nesvo &&
      (await window.nesvo.listComputers()).some(
        computer => computer.id === 'local' && computer.status === 'connected',
      ),
  );
const retry = async action => {
  const stop = Date.now() + 30_000;
  for (;;) {
    try {
      return await action();
    } catch (error) {
      if (Date.now() > stop) throw error;
      await delay(250);
    }
  }
};
const navButton = name =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const waitCount = async (locator, expected) => {
  const stop = Date.now() + 15_000;
  while ((await locator.count()) !== expected) {
    if (Date.now() > stop)
      assert.fail(`Expected ${expected} of ${locator.toString()}`);
    await delay(100);
  }
};
const cli = async (token, ...args) => {
  const result = await promisify(execFile)(
    process.execPath,
    [cliPath, 'config', ...args, '--json'],
    {
      env: {
        ...env,
        NESVO_CONFIG_TOKEN: token,
        NESVO_CONFIG_CONFIG: '',
        NESVO_CONFIG_SSH: '',
        NESVO_CONFIG_COMPUTER: '',
      },
      windowsHide: true,
    },
  ).catch(error => error);
  return JSON.parse(result.stdout);
};
const applyWithMcp = async (token, target, version, draft) => {
  const mcp = spawn(process.execPath, [cliPath, 'mcp'], {
    env: { ...env, NESVO_CONFIG_TOKEN: token },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const lines = createInterface({ input: mcp.stdout })[Symbol.asyncIterator]();
  const rpc = async (id, method, params) => {
    mcp.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n',
    );
    return JSON.parse((await lines.next()).value).result;
  };
  await rpc(1, 'initialize', { protocolVersion: '2025-11-25' });
  mcp.stdin.write(
    JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) +
      '\n',
  );
  const result = await rpc(2, 'tools/call', {
    name: 'config_apply',
    arguments: {
      target,
      actionId: randomUUID(),
      operation: 'update',
      baseVersion: version,
      draft,
    },
  });
  mcp.stdin.end();
  return result.structuredContent;
};

try {
  if (screenshots) await mkdir(screenshots, { recursive: true });
  const write = async (relative, content) => {
    const file = join(project, relative);
    await mkdir(join(file, '..'), { recursive: true });
    await writeFile(file, content);
  };
  await write(
    '.agents/tasks/review.md',
    '---\nworkflow: review\ntitle: Release review\n---\nReview the candidate.\n',
  );
  await write(
    '.agents/workflows/workflows/review.md',
    '---\nname: review\nsteps: [approve]\n---\n',
  );
  await write(
    '.agents/workflows/steps/approve.md',
    '---\nname: approve\ntype: human\nphase: pre-done\n---\nIs the candidate ready to proceed?\n',
  );
  application = await electron.launch({
    executablePath: requireDesktop('electron'),
    args: [resolve('apps/desktop'), '--force-device-scale-factor=1'],
    env,
  });
  page = await application.firstWindow();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', error => failures.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await connected();
  await retry(() => page.evaluate(() => window.nesvo.setColorScheme('dark')));
  await page.evaluate(() => localStorage.setItem('nesvo.onboarding.v1', 'completed'));
  await page.reload();
  await navButton('Inbox').first().waitFor();
  await connected();

  await waitCount(navButton('Workflows'), 0);
  await waitCount(navButton('Pull requests'), 0);
  await waitCount(navButton('Costs'), 0);
  await waitCount(navButton('Computers'), 0);
  await navButton('New session').first().waitFor();
  await page.keyboard.press('Control+K');
  const palette = page.getByRole('dialog');
  await palette.getByRole('option', { name: /Open Inbox/ }).waitFor();
  assert.equal(
    await palette.getByRole('option', { name: /Open Workflows/ }).count(),
    0,
  );
  await page.keyboard.press('Escape');
  await page
    .getByRole('group', { name: 'Provider limits' })
    .getByRole('button', { name: 'Account and limits', exact: true })
    .waitFor();
  await capture('defaults');

  await navButton('Settings').first().click();
  const sections = page.getByRole('navigation', { name: 'Settings sections' });
  await sections.getByRole('button', { name: 'Features', exact: true }).waitFor();
  for (const hidden of ['Workflows', 'Automations', 'Computers', 'Phone access'])
    assert.equal(
      await sections.getByRole('button', { name: hidden, exact: true }).count(),
      0,
      hidden,
    );
  await sections.getByRole('button', { name: 'Devices', exact: true }).click();
  await page.getByRole('region', { name: 'Devices', exact: true }).waitFor();
  await sections.getByRole('button', { name: 'Data', exact: true }).click();
  await page.waitForFunction(
    () =>
      document.querySelector(
        '[aria-label="Settings breadcrumb"] [aria-current="page"]',
      )?.textContent === 'Data',
  );
  const data = page.getByRole('region', { name: 'Data', exact: true });
  await data.getByRole('region', { name: 'Backups' }).waitFor();
  assert.equal(await data.getByRole('region', { name: 'Privacy' }).count(), 0);
  await capture('settings-menu');
  await sections.getByRole('button', { name: 'Features', exact: true }).click();
  await page.getByRole('region', { name: 'Other feature areas' }).waitFor();
  await capture('settings');
  await page.keyboard.press('Escape');

  await connected();
  await retry(() =>
    page.evaluate(
    directory =>
      window.nesvo.workflows.startTask('local', {
        directory,
        specPath: '.agents/tasks/review.md',
        workflowName: 'review',
        provider: 'Claude Code',
        model: 'sonnet',
        mode: 'read-only',
        isolation: 'none',
        gateProvider: 'Claude Code',
        gateModel: 'sonnet',
      }),
    project,
  ),
  );
  await navButton('Inbox').first().click();
  const gate = page.getByRole('article', {
    name: 'Workflow gate: approve',
    exact: true,
  });
  await gate.waitFor();
  await delay(1000);
  await navButton('Inbox').first().click();
  await gate.waitFor();
  const notice = page.locator('[data-hidden-feature-notice]');
  await notice.waitFor();
  assert.match(await notice.innerText(), /Workflows/);
  await capture('notice');
  await notice.getByRole('button', { name: 'Show this feature' }).click();
  await navButton('Workflows').first().waitFor();
  await notice.waitFor({ state: 'detached' });
  await gate.waitFor();

  const enrollment = await page.evaluate(() =>
    window.nesvo.configuration.enroll(
      {
        name: 'Feature maturity smoke',
        grants: [
          {
            area: 'settings',
            verbs: ['read', 'apply'],
            global: true,
            projects: [],
          },
        ],
        confirmed: true,
      },
      'local',
    ),
  );
  const current = await cli(
    enrollment.token,
    'get',
    'settings',
    'experimental-features',
  );
  assert.deepEqual(current.target.value, {
    kind: 'experimental-features',
    value: { mode: 'selected', areas: ['workflows'] },
  });
  const unknownDraft = join(directory, 'unknown.json');
  await writeFile(
    unknownDraft,
    JSON.stringify({
      kind: 'experimental-features',
      value: { mode: 'selected', areas: ['session-chat'] },
    }),
  );
  const refused = await cli(
    enrollment.token,
    'apply',
    'settings',
    'experimental-features',
    '--op',
    'update',
    '--base',
    String(current.target.version.revision),
    '--input-file',
    unknownDraft,
  );
  assert.equal(refused.ok, false, JSON.stringify(refused));
  const hideDraft = join(directory, 'hide.json');
  await writeFile(
    hideDraft,
    JSON.stringify({
      kind: 'experimental-features',
      value: { mode: 'selected', areas: [] },
    }),
  );
  const hidden = await cli(
    enrollment.token,
    'apply',
    'settings',
    'experimental-features',
    '--op',
    'update',
    '--base',
    String(current.target.version.revision),
    '--input-file',
    hideDraft,
  );
  assert.equal(hidden.receipt.status, 'applied', JSON.stringify(hidden));
  await waitCount(navButton('Workflows'), 0);
  await notice.waitFor();

  const afterHide = await cli(
    enrollment.token,
    'get',
    'settings',
    'experimental-features',
  );
  const all = await applyWithMcp(
    enrollment.token,
    afterHide.target.target,
    afterHide.target.version,
    { kind: 'experimental-features', value: { mode: 'all' } },
  );
  assert.equal(all.receipt.status, 'applied', JSON.stringify(all));
  await navButton('Workflows').first().waitFor();
  await navButton('Costs').first().waitFor();
  await navButton('Computers').first().waitFor();
  await notice.waitFor({ state: 'detached' });
  await capture('all-enabled');

  await navButton('Settings').first().click();
  await sections.getByRole('button', { name: 'Features', exact: true }).click();
  await page.getByRole('region', { name: 'Other feature areas' }).waitFor();
  assert.equal(
    await page
      .getByRole('switch', { name: 'Show all experimental features' })
      .getAttribute('aria-checked'),
    'true',
  );
  await capture('settings-all');
  await page.keyboard.press('Escape');
  assert.deepEqual(failures, []);
  console.log(
    JSON.stringify({ result: 'passed', platform: process.platform }),
  );
} finally {
  await application?.close().catch(() => undefined);
  await rm(directory, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 200,
  });
}
