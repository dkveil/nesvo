import assert from 'node:assert/strict';
import test from 'node:test';
import { startHost, temporaryEnvironment } from './support/host-process.mjs';
import {
  createSession,
  runs,
  waitForSettled,
  waitForStatus,
} from './support/sessions.mjs';

const RUN_MODE = { claude: 'permissionMode', codex: 'sandboxMode' };
const FULL = { claude: 'bypassPermissions', codex: 'danger-full-access' };

const start = async t => {
  const context = temporaryEnvironment(t);
  context.environment.NESVO_NEXT_FIXTURE_FULL_ACCESS = '1';
  const host = await startHost(context.environment, t).ready();
  return { ...context, host };
};

const rejectsLocked = (promise, pattern) =>
  assert.rejects(
    promise,
    error => error.code === 'full_access_locked' && pattern.test(error.message),
  );

const fullAccessSession = (host, workspace, provider, extra = {}) =>
  createSession(host, workspace, provider, 'Run with full access', {
    mode: 'full-access',
    ...extra,
  });

for (const provider of ['claude', 'codex']) {
  test(`P1-18 Full access is unavailable until the host switch is on (${provider})`, async t => {
    const { host, workspace, environment } = await start(t);
    assert.deepEqual(await host.request('settings.get'), {
      fullAccessEnabled: false,
    });
    await rejectsLocked(
      fullAccessSession(host, workspace, provider, { confirmFullAccess: true }),
      /turned off on this computer/,
    );
    assert.deepEqual((await host.request('sessions.list')).sessions, []);
    assert.deepEqual(runs(environment), []);
  });

  test(`P1-18 Full access needs a confirmation for each session (${provider})`, async t => {
    const { host, workspace, environment } = await start(t);
    await host.request('settings.setFullAccess', { enabled: true });
    await rejectsLocked(
      fullAccessSession(host, workspace, provider),
      /Confirm Full access for this session/,
    );
    const { session } = await fullAccessSession(host, workspace, provider, {
      confirmFullAccess: true,
    });
    assert.equal(session.mode, 'full-access');
    await waitForSettled(host, session.id);
    await host.request('sessions.send', {
      sessionId: session.id,
      text: 'Keep going',
    });
    await waitForSettled(host, session.id);
    await rejectsLocked(
      fullAccessSession(host, workspace, provider),
      /Confirm Full access for this session/,
    );
    assert.deepEqual(
      runs(environment).map(run => run[RUN_MODE[provider]]),
      [FULL[provider], FULL[provider]],
    );
  });

  test(`P1-18 leaving Full access revokes the confirmation, and turning the switch off stops its turns (${provider})`, async t => {
    const { host, workspace, environment } = await start(t);
    await host.request('settings.setFullAccess', { enabled: true });
    const { session } = await fullAccessSession(host, workspace, provider, {
      confirmFullAccess: true,
    });
    await waitForSettled(host, session.id);
    await host.request('sessions.send', {
      sessionId: session.id,
      text: 'Back to read-only',
      mode: 'read-only',
    });
    await waitForSettled(host, session.id);
    await rejectsLocked(
      host.request('sessions.send', {
        sessionId: session.id,
        text: 'Full again',
        mode: 'full-access',
      }),
      /Confirm Full access for this session/,
    );
    await host.request('sessions.send', {
      sessionId: session.id,
      text: 'fixture:hold\nFull again',
      mode: 'full-access',
      confirmFullAccess: true,
    });
    await waitForStatus(host, session.id, 'running');
    await new Promise(resolve => setTimeout(resolve, 300));
    assert.deepEqual(
      await host.request('settings.setFullAccess', { enabled: false }),
      { fullAccessEnabled: false },
    );
    const stopped = await waitForSettled(host, session.id);
    assert.equal(stopped.session.status, 'stopped');
    await rejectsLocked(
      host.request('sessions.send', {
        sessionId: session.id,
        text: 'Still full?',
        confirmFullAccess: true,
      }),
      /turned off on this computer/,
    );
    await host.request('settings.setFullAccess', { enabled: true });
    await rejectsLocked(
      host.request('sessions.send', { sessionId: session.id, text: 'Again' }),
      /Confirm Full access for this session/,
    );
    assert.equal(runs(environment).length, 3);
  });
}

test('P1-18 defaults never select Full access', async t => {
  const { host, workspace, environment } = await start(t);
  await host.request('settings.setFullAccess', { enabled: true });
  for (const provider of ['claude', 'codex']) {
    const { session } = await host.request('sessions.create', {
      provider,
      model: provider === 'claude' ? 'default' : 'fixture-codex',
      effort: null,
      folder: workspace,
      text: 'No mode given',
    });
    assert.equal(session.mode, 'read-only');
    await waitForSettled(host, session.id);
    await host.request('sessions.send', {
      sessionId: session.id,
      text: 'Still no mode',
    });
    const settled = await waitForSettled(host, session.id);
    assert.equal(settled.session.mode, 'read-only');
  }
  assert.deepEqual(
    runs(environment).map(run => run.permissionMode ?? run.sandboxMode),
    ['plan', 'plan', 'read-only', 'read-only'],
  );
});

test('P1-18 the host switch survives a restart and starts off on a new data directory', async t => {
  const { host, environment } = await start(t);
  assert.equal((await host.request('settings.get')).fullAccessEnabled, false);
  await host.request('settings.setFullAccess', { enabled: true });
  await host.stop();
  const restarted = await startHost(environment, t).ready();
  assert.equal(
    (await restarted.request('settings.get')).fullAccessEnabled,
    true,
  );
});
