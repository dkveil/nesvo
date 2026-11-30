import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { _electron as electron } from 'playwright';
import { showExperimentalFeatures } from './show-experimental-features.mjs';

const directory = await realpath(
  await mkdtemp(join(tmpdir(), 'nesvo-d95-desktop-')),
);
const cwd = join(directory, 'storefront');
const screenshots = process.env.NESVO_D95_SCREENSHOTS;
const requireDesktop = createRequire(resolve('apps/desktop/package.json'));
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
};
delete env.ELECTRON_RUN_AS_NODE;

let application;
let page;
const failures = [];

const api = (method, ...input) =>
  page.evaluate(({ method, input }) => window.nesvo[method](...input), {
    method,
    input,
  });
const waitFor = async (label, read, test) => {
  const stop = Date.now() + 30_000;
  let value;
  do {
    value = await read();
    if (test(value)) return value;
    await delay(100);
  } while (Date.now() < stop);
  assert.fail(`Timed out: ${label}`);
};
const capture = async name => {
  if (!screenshots) return;
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
  ]) {
    await application.evaluate(
      async ({ BrowserWindow }, size) => {
        BrowserWindow.getAllWindows()[0].setContentSize(size[0], size[1]);
      },
      [width, height],
    );
    await page.evaluate(
      () =>
        new Promise(done =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    );
    const result = await application.evaluate(async ({ BrowserWindow }) => {
      const image =
        await BrowserWindow.getAllWindows()[0].webContents.capturePage(
          undefined,
          { stayHidden: true, stayAwake: true },
        );
      return image.toPNG().toString('base64');
    });
    await writeFile(
      join(screenshots, `d95-${width}x${height}-${name}.png`),
      Buffer.from(result, 'base64'),
    );
  }
};

try {
  for (const folder of ['steps', 'workflows'])
    await mkdir(join(cwd, '.agents', 'workflows', folder), { recursive: true });
  await writeFile(
    join(cwd, '.agents', 'workflows', 'steps', 'approve.md'),
    '---\nname: approve\ntype: human\nphase: pre-done\n---\nApprove the stage result.\n',
  );
  for (const name of ['ship-stage', 'review-stage'])
    await writeFile(
      join(cwd, '.agents', 'workflows', 'workflows', name + '.md'),
      '---\nname: ' + name + '\nsteps: [approve]\n---\n',
    );
  if (screenshots) await mkdir(screenshots, { recursive: true });
  application = await electron.launch({
    executablePath: requireDesktop('electron'),
    args: [
      resolve('apps/desktop'),
      '--remote-debugging-port=9251',
      '--force-device-scale-factor=1',
    ],
    env,
  });
  await showExperimentalFeatures(application);
  page = await application.firstWindow();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', error => failures.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(
    async () =>
      !!window.nesvo &&
      (await window.nesvo.listComputers()).some(
        computer => computer.id === 'local' && computer.status === 'connected',
      ),
  );
  const policy = await waitFor(
    'session control available',
    () => api('readSessionControlPolicy', 'local').catch(() => null),
    value => !!value,
  );
  await api('setColorScheme', 'dark');
  await api('saveSessionControlPolicy', { ...policy, enabled: true }, 'local');
  assert.deepEqual(await api('readWorkflowLaunchPolicy', 'local'), {
    policy: { entries: [] },
    revision: 0,
  });
  const coordinator = await api('createSession', {
    title: 'Release wave',
    directory: cwd,
    provider: 'Claude Code',
    model: 'default',
  });
  const stage = (title, workflow = 'ship-stage') => ({
    tool: 'session_start_workflow',
    arguments: { workflow, title, prompt: 'fixture:context' },
  });
  await api('sendMessage', {
    sessionId: coordinator.id,
    messageId: randomUUID(),
    text:
      'fixture:nesvo ' +
      JSON.stringify([
        stage('Stage 1 · Cart totals'),
        stage('Stage 2 · Checkout copy'),
        stage('Stage 3 · Receipt email'),
        stage('Stage 4 · Review notes', 'review-stage'),
      ]),
  });
  await page.getByRole('button', { name: 'Inbox', exact: true }).click();
  const inbox = page.getByRole('region', { name: 'Inbox', exact: true });
  const group = inbox.getByRole('article', {
    name: '4 workflow launches from Release wave',
    exact: true,
  });
  await group.getByRole('button', { name: 'Allow all once', exact: true }).waitFor();
  assert.equal(await group.getByRole('button', { name: 'Always allow', exact: true }).count(), 0);
  await group.getByRole('button', { name: 'Show all 4', exact: true }).click();
  const requests = inbox.getByRole('article', {
    name: 'Workflow launch request from Release wave',
  });
  await waitFor(
    'four launch requests',
    () => requests.count(),
    count => count === 4,
  );
  await requests
    .first()
    .getByRole('button', { name: 'Always allow', exact: true })
    .waitFor();
  await capture('inbox-launch-decisions');
  await requests
    .filter({ hasText: 'Stage 1' })
    .getByRole('button', { name: 'Allow once', exact: true })
    .click();
  await waitFor(
    'one launch admitted',
    () => requests.getByRole('button', { name: 'Allow once' }).count(),
    count => count === 3,
  );
  await requests
    .filter({ hasText: 'Stage 2' })
    .getByRole('button', { name: 'Always allow', exact: true })
    .click();
  const saved = await waitFor(
    'saved launch entry',
    () => api('readWorkflowLaunchPolicy', 'local'),
    value => value.policy.entries.length === 1,
  );
  assert.deepEqual(saved.policy.entries[0], {
    workflow: 'ship-stage',
    folder: cwd,
    modes: ['read-only'],
  });
  await waitFor(
    'three launched stages, the third released by the saved entry',
    async () =>
      (await api('listSessions')).filter(
        session =>
          session.parentId === coordinator.id && session.workflowRunId,
      ).length,
    count => count === 3,
  );
  await waitFor(
    'one launch still waiting',
    () => requests.getByRole('button', { name: 'Allow once' }).count(),
    count => count === 1,
  );
  await inbox.getByText(/approve/).first().waitFor();
  await delay(1500);
  await capture('inbox-gates');

  await page.getByRole('button', { name: 'Workflows', exact: true }).click();
  await page
    .getByRole('region', { name: 'Workflows', exact: true })
    .getByRole('button', { name: 'Flows', exact: true })
    .click();
  const flows = page.getByRole('region', { name: 'Flows', exact: true });
  await flows
    .getByText(/Stage \d · /)
    .first()
    .waitFor();
  await capture('flows');

  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await settings
    .getByRole('button', { name: 'Session control', exact: true })
    .click();
  const launches = settings.getByRole('region', {
    name: 'Workflow launches',
    exact: true,
  });
  await launches.getByText('ship-stage', { exact: true }).waitFor();
  await launches.scrollIntoViewIfNeeded();
  await capture('settings-launch-policy');
  await launches.getByRole('button', { name: 'Add launch', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Allow a workflow launch' });
  await dialog.getByLabel('Workflow', { exact: true }).fill('*');
  await dialog.getByLabel('Folder', { exact: true }).fill(cwd + '/*');
  await dialog.getByLabel('Accept edits', { exact: true }).click();
  await capture('settings-add-launch');
  await dialog.getByRole('button', { name: 'Allow launch', exact: true }).click();
  await launches.getByText('Any workflow', { exact: true }).waitFor();
  assert.equal(
    (await api('readWorkflowLaunchPolicy', 'local')).policy.entries.length,
    2,
  );
  await launches
    .getByRole('button', { name: /^Remove launch \* in / })
    .click();
  await waitFor(
    'entry removed',
    () => api('readWorkflowLaunchPolicy', 'local'),
    value => value.policy.entries.length === 1 && value.revision === 3,
  );
  assert.deepEqual(failures, []);
  console.log(
    'D95 desktop fixture passed: launch decisions, Always allow, human gates, Flows and the launch policy settings.',
  );
} finally {
  await application?.close().catch(() => undefined);
  await rm(directory, { recursive: true, force: true, maxRetries: 5 });
}
