import assert from 'node:assert/strict';
import test from 'node:test';
import { startHost, temporaryEnvironment } from './support/host-process.mjs';
import {
  alive,
  createSession,
  holdInfo,
  kinds,
  runs,
  waitForSettled,
  waitUntil,
} from './support/sessions.mjs';

const PREFIX = { claude: 'Fixture', codex: 'Codex fixture' };

test('P1-8 history, selection, status and ordering survive a host restart', async t => {
  const { environment, workspace } = temporaryEnvironment(t);
  const first = await startHost(environment, t).ready();
  const older = await createSession(
    first,
    workspace,
    'claude',
    'Older session',
  );
  await waitForSettled(first, older.session.id);
  const newer = await createSession(first, workspace, 'codex', 'fixture:fail');
  await waitForSettled(first, newer.session.id);
  await first.request('view.select', { sessionId: older.session.id });
  const before = await first.request('sessions.list');
  assert.deepEqual(
    before.sessions.map(session => session.id),
    [newer.session.id, older.session.id],
  );
  const history = await first.request('sessions.get', {
    sessionId: older.session.id,
  });
  assert.equal((await first.stop()).code, 0);

  const second = await startHost(environment, t).ready();
  assert.deepEqual(await second.request('sessions.list'), before);
  assert.deepEqual(
    await second.request('sessions.get', { sessionId: older.session.id }),
    history,
  );
  assert.deepEqual(
    before.sessions.map(session => session.status),
    ['failed', 'completed'],
  );
  assert.deepEqual(await second.request('view.get'), {
    selectedSessionId: older.session.id,
  });

  await second.request('sessions.send', {
    sessionId: older.session.id,
    text: 'Follow-up',
  });
  await waitForSettled(second, older.session.id);
  const reordered = await second.request('sessions.list');
  assert.deepEqual(
    reordered.sessions.map(session => session.id),
    [older.session.id, newer.session.id],
  );
  await second.request('view.select', { sessionId: null });
  assert.deepEqual(await second.request('view.get'), {
    selectedSessionId: null,
  });
  await assert.rejects(
    second.request('view.select', { sessionId: 'missing' }),
    error => error.code === 'not_found',
  );
});

for (const provider of ['claude', 'codex']) {
  test(`P1-9 a turn cut off by a host crash is marked interrupted, never replayed, and continues the thread (${provider})`, async t => {
    const { environment, workspace } = temporaryEnvironment(t);
    const first = await startHost(environment, t).ready();
    const { session } = await createSession(
      first,
      workspace,
      provider,
      'fixture:hold',
    );
    const hold = await waitUntil(() => holdInfo(environment, provider));
    await waitUntil(
      async () =>
        (await first.request('sessions.get', { sessionId: session.id }))
          .messages.length === 2,
    );
    await first.stop('SIGKILL');
    try {
      process.kill(hold.pid, 'SIGKILL');
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
    }
    await waitUntil(() => !alive(hold.pid));

    const second = await startHost(environment, t).ready();
    const recovered = await second.request('sessions.get', {
      sessionId: session.id,
    });
    assert.equal(recovered.session.status, 'interrupted');
    assert.deepEqual(kinds(recovered.messages), [
      'operator',
      'agent',
      'notice',
    ]);
    assert.equal(recovered.messages[1].streaming, false);
    assert.match(recovered.messages[2].text, /Nothing was replayed/);
    await new Promise(resolve => setTimeout(resolve, 500));
    assert.equal(
      runs(environment).length,
      1,
      'restart must not replay the turn',
    );

    await second.request('sessions.send', {
      sessionId: session.id,
      text: 'Please continue',
    });
    const continued = await waitForSettled(second, session.id);
    assert.equal(continued.session.status, 'completed');
    assert.equal(
      continued.messages.at(-1).text,
      `${PREFIX[provider]} resumed reply.`,
    );
    const [original, next] = runs(environment);
    assert.equal(next.threadId, original.threadId);
    assert.equal(next.resume, true);
    assert.equal(next.prompt.trim(), 'Please continue');
  });

  test(`P1-9 a graceful host shutdown interrupts the turn and stops the provider (${provider})`, async t => {
    const { environment, workspace } = temporaryEnvironment(t);
    const first = await startHost(environment, t).ready();
    const { session } = await createSession(
      first,
      workspace,
      provider,
      'fixture:hold',
    );
    const hold = await waitUntil(() => holdInfo(environment, provider));
    assert.equal((await first.stop('SIGTERM')).code, 0);
    await waitUntil(
      () => !alive(hold.pid),
      5000,
      'the provider process to exit',
    );
    const second = await startHost(environment, t).ready();
    const recovered = await second.request('sessions.get', {
      sessionId: session.id,
    });
    assert.equal(recovered.session.status, 'interrupted');
    assert.equal(recovered.messages.at(-1).kind, 'notice');
    assert.match(
      recovered.messages.at(-1).text,
      /host stopped before this turn finished/,
    );
    assert.equal(
      recovered.messages.filter(message => message.kind === 'notice').length,
      1,
    );
    assert.equal(runs(environment).length, 1);
  });
}
