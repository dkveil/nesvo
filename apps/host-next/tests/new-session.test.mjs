import assert from 'node:assert/strict';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { startHost, temporaryEnvironment } from './support/host-process.mjs';
import { createSession, runs, waitForSettled } from './support/sessions.mjs';

test('P1-3 the host refuses a folder that is relative, missing or not a directory', async t => {
  const { environment, workspace, root } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  const file = join(root, 'file.txt');
  writeFileSync(file, 'text');
  for (const folder of [
    '',
    'relative/folder',
    join(root, 'missing'),
    file,
    join(root, 'missing', '..', 'x'),
  ])
    await assert.rejects(
      createSession(host, folder, 'claude', 'Analyse this'),
      error => error.code === 'invalid_folder',
      folder,
    );
  assert.deepEqual((await host.request('sessions.list')).sessions, []);
  assert.deepEqual(runs(environment), []);
  const created = await createSession(
    host,
    workspace,
    'claude',
    'Analyse this',
  );
  assert.equal(created.session.folder, workspace);
});

test('P1-3 the folder is stored as its resolved absolute path', async t => {
  const { environment, workspace, root } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  const link = join(root, 'link-to-workspace');
  symlinkSync(workspace, link);
  const nested = join(workspace, 'nested');
  mkdirSync(nested);
  const viaLink = await createSession(host, `${link}/`, 'claude', 'First');
  assert.equal(viaLink.session.folder, workspace);
  const viaDots = await createSession(
    host,
    join(nested, '..', 'nested'),
    'codex',
    'Second',
  );
  assert.equal(viaDots.session.folder, nested);
  await waitForSettled(host, viaLink.session.id);
  await waitForSettled(host, viaDots.session.id);
  assert.deepEqual(
    runs(environment)
      .map(run => run.cwd)
      .sort(),
    [nested, workspace].sort(),
  );
});

test('P1-4 the title is the trimmed first line of the first message, capped at 100 characters', async t => {
  const { environment, workspace } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  const cases = [
    ['  Explain   the build  \nSecond line', 'Explain the build'],
    ['\n\n   Leading blank lines\nrest', 'Leading blank lines'],
    [`${'a'.repeat(99)} ${'b'.repeat(20)}`, 'a'.repeat(99)],
    ['x'.repeat(150), 'x'.repeat(100)],
  ];
  for (const [text, title] of cases) {
    const { session } = await createSession(host, workspace, 'codex', text);
    assert.equal(session.title, title);
    assert.ok(session.title.length <= 100);
    const { messages } = await host.request('sessions.get', {
      sessionId: session.id,
    });
    assert.equal(messages[0].kind, 'operator');
    assert.equal(messages[0].text, text.trim());
  }
});

test('P1 the first message creates the session and starts a read-only turn on each provider', async t => {
  const { environment, workspace } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  const claude = await createSession(
    host,
    workspace,
    'claude',
    'Review the code',
    { model: 'opus', effort: 'high' },
  );
  const codex = await createSession(
    host,
    workspace,
    'codex',
    'Review the code',
    { model: 'fixture-codex-mini', effort: 'low' },
  );
  for (const { session } of [claude, codex]) {
    assert.equal(session.status, 'running');
    const settled = await waitForSettled(host, session.id);
    assert.equal(settled.session.status, 'completed');
  }
  const [claudeRun, codexRun] = ['claude', 'codex'].map(provider =>
    runs(environment).find(run => run.provider === provider),
  );
  assert.deepEqual(
    [
      claudeRun.permissionMode,
      claudeRun.tools,
      claudeRun.model,
      claudeRun.effort,
      claudeRun.resume,
    ],
    ['plan', 'Read,Glob,Grep', 'opus', 'high', false],
  );
  assert.deepEqual(
    [codexRun.sandbox, codexRun.model, codexRun.effort, codexRun.resume],
    ['readOnly', 'fixture-codex-mini', 'low', false],
  );
  const { sessions } = await host.request('sessions.list');
  assert.deepEqual(
    sessions.map(session => [session.provider, session.model, session.effort]),
    [
      ['codex', 'fixture-codex-mini', 'low'],
      ['claude', 'opus', 'high'],
    ],
  );
});

test('P1-3 the host refuses a folder it cannot read', async t => {
  const { environment, root, data, home, workspace } = temporaryEnvironment(t);
  const locked = join(root, 'locked');
  mkdirSync(locked);
  chmodSync(locked, 0o000);
  const asRoot = process.getuid?.() === 0;
  if (asRoot)
    for (const directory of [
      root,
      data,
      home,
      workspace,
      environment.NESVO_NEXT_FIXTURE_STATE,
    ])
      chmodSync(directory, 0o777);
  const executable = join(root, 'node');
  if (asRoot) {
    copyFileSync(process.execPath, executable);
    chmodSync(executable, 0o755);
  }
  const host = await startHost(
    environment,
    t,
    asRoot ? { uid: 65534, gid: 65534, executable } : {},
  ).ready();
  await assert.rejects(
    createSession(host, locked, 'claude', 'Read this'),
    error =>
      error.code === 'invalid_folder' && /cannot be read/.test(error.message),
  );
  assert.deepEqual((await host.request('sessions.list')).sessions, []);
  assert.deepEqual(runs(environment), []);
  await host.stop();
  chmodSync(locked, 0o700);
});
