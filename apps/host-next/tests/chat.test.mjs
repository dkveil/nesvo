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

const PROVIDERS = ['claude', 'codex'];
const PREFIX = { claude: 'Fixture', codex: 'Codex fixture' };

for (const provider of PROVIDERS) {
  test(`P1-5 a sent message streams the reply in order (${provider})`, async t => {
    const { environment, workspace } = temporaryEnvironment(t);
    const host = await startHost(environment, t).ready();
    const { session } = await createSession(
      host,
      workspace,
      provider,
      'fixture:stream\nWhat does this project do?',
    );
    const settled = await waitForSettled(host, session.id);
    assert.equal(settled.session.status, 'completed');
    assert.deepEqual(kinds(settled.messages), [
      'operator',
      'agent',
      'tool',
      'agent',
    ]);
    assert.deepEqual(
      settled.messages.map(message => message.seq),
      [0, 1, 2, 3],
    );
    assert.equal(settled.messages[1].text, 'Reading the project.');
    assert.equal(
      settled.messages[3].text,
      `${PREFIX[provider]} streamed reply in order.`,
    );
    assert.equal(settled.messages[2].toolStatus, 'completed');
    assert.equal(
      settled.messages[2].toolName,
      provider === 'claude' ? 'Read' : 'Command',
    );
    assert.equal(
      settled.messages[2].text,
      provider === 'claude' ? 'README.md' : 'cat README.md',
    );
    assert.ok(settled.messages.every(message => !message.streaming));
    assert.ok(
      !settled.messages.some(message => message.text.includes('Subagent')),
    );
    const updates = host.events
      .filter(
        event =>
          event.type === 'message.updated' &&
          event.message.id === settled.messages[3].id,
      )
      .map(event => event.message.text);
    assert.ok(updates.length >= 3, 'the reply arrives in several updates');
    for (let index = 1; index < updates.length; index += 1)
      assert.ok(
        updates[index].startsWith(updates[index - 1]),
        'each update extends the previous text',
      );
    const firstUpdate = host.events.findIndex(
      event =>
        event.type === 'message.updated' &&
        event.message.id === settled.messages[1].id,
    );
    const toolUpdate = host.events.findIndex(
      event =>
        event.type === 'message.updated' &&
        event.message.id === settled.messages[2].id,
    );
    const lastUpdate = host.events.findIndex(
      event =>
        event.type === 'message.updated' &&
        event.message.id === settled.messages[3].id,
    );
    assert.ok(firstUpdate < toolUpdate && toolUpdate < lastUpdate);
    const statuses = host.events
      .filter(
        event =>
          event.type === 'session.updated' && event.session.id === session.id,
      )
      .map(event => event.session.status);
    assert.equal(statuses.at(-1), 'completed');
  });

  test(`P1-6 Stop ends the active turn and the session accepts the next message (${provider})`, async t => {
    const { environment, workspace } = temporaryEnvironment(t);
    const host = await startHost(environment, t).ready();
    const { session } = await createSession(
      host,
      workspace,
      provider,
      'fixture:hold',
    );
    const hold = await waitUntil(
      () => holdInfo(environment, provider),
      10_000,
      'the held turn',
    );
    await waitUntil(async () =>
      (
        await host.request('sessions.get', { sessionId: session.id })
      ).messages.some(message => message.kind === 'agent'),
    );
    const stopped = await host.request('sessions.stop', {
      sessionId: session.id,
    });
    assert.equal(stopped.session.status, 'stopped');
    await waitUntil(
      () => !alive(hold.pid),
      5000,
      'the provider process to exit',
    );
    const after = await host.request('sessions.get', { sessionId: session.id });
    assert.deepEqual(kinds(after.messages), ['operator', 'agent', 'notice']);
    assert.match(after.messages[2].text, /Stopped/);
    await assert.rejects(
      host.request('sessions.stop', { sessionId: session.id }),
      error => error.code === 'no_active_turn',
    );
    await host.request('sessions.send', {
      sessionId: session.id,
      text: 'Continue please',
    });
    const next = await waitForSettled(host, session.id);
    assert.equal(next.session.status, 'completed');
    assert.equal(
      next.messages.at(-1).text,
      `${PREFIX[provider]} resumed reply.`,
    );
    const providerRuns = runs(environment);
    assert.equal(providerRuns.length, 2);
    assert.equal(providerRuns[1].threadId, providerRuns[0].threadId);
    assert.equal(providerRuns[1].resume, true);
  });

  test(`P1-7 a message sent during an active turn is refused with a clear reason (${provider})`, async t => {
    const { environment, workspace } = temporaryEnvironment(t);
    const host = await startHost(environment, t).ready();
    const { session } = await createSession(
      host,
      workspace,
      provider,
      'fixture:hold',
    );
    await waitUntil(() => holdInfo(environment, provider));
    await assert.rejects(
      host.request('sessions.send', {
        sessionId: session.id,
        text: 'Are you there?',
      }),
      error =>
        error.code === 'turn_active' &&
        /Wait for it to finish or use Stop/.test(error.message),
    );
    const during = await host.request('sessions.get', {
      sessionId: session.id,
    });
    assert.equal(during.session.status, 'running');
    assert.ok(
      !during.messages.some(message => message.text === 'Are you there?'),
    );
    await host.request('sessions.stop', { sessionId: session.id });
    assert.equal(runs(environment).length, 1);
  });

  test(`P1-10 a provider failure shows its cause and the session stays usable (${provider})`, async t => {
    const { environment, workspace } = temporaryEnvironment(t);
    const host = await startHost(environment, t).ready();
    const { session } = await createSession(
      host,
      workspace,
      provider,
      'fixture:fail',
    );
    const failed = await waitForSettled(host, session.id);
    assert.equal(failed.session.status, 'failed');
    const error = failed.messages.at(-1);
    assert.equal(error.kind, 'error');
    assert.match(
      error.text,
      /reported an error: Fixture upstream is overloaded\./,
    );
    await host.request('sessions.send', {
      sessionId: session.id,
      text: 'fixture:sign-in',
    });
    const signIn = await waitForSettled(host, session.id);
    assert.equal(signIn.session.status, 'failed');
    assert.match(signIn.messages.at(-1).text, /sign in again/);
    await host.request('sessions.send', {
      sessionId: session.id,
      text: 'fixture:exit',
    });
    const crashed = await waitForSettled(host, session.id);
    assert.equal(crashed.session.status, 'interrupted');
    assert.equal(crashed.messages.at(-1).kind, 'error');
    assert.match(crashed.messages.at(-1).text, /exit 73|closed before/);
    assert.ok(
      crashed.messages.some(
        message => message.text === 'Partial answer before the crash.',
      ),
    );
    await host.request('sessions.send', {
      sessionId: session.id,
      text: 'Try again',
    });
    const recovered = await waitForSettled(host, session.id);
    assert.equal(recovered.session.status, 'completed');
    assert.equal(recovered.messages.at(-1).kind, 'agent');
    assert.equal(new Set(runs(environment).map(run => run.threadId)).size, 1);
  });
}

test('P1-10 a provider that cannot start shows the cause in the conversation', async t => {
  const { environment, workspace } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  const { session } = await createSession(
    host,
    workspace,
    'claude',
    'First message',
  );
  await waitForSettled(host, session.id);
  await host.stop();
  const broken = await startHost(
    { ...environment, NESVO_NEXT_CLAUDE_EXECUTABLE: '/nonexistent/claude' },
    t,
  ).ready();
  await broken.request('sessions.send', {
    sessionId: session.id,
    text: 'Second message',
  });
  const failed = await waitForSettled(broken, session.id);
  assert.equal(failed.session.status, 'failed');
  assert.equal(failed.messages.at(-1).kind, 'error');
  assert.match(failed.messages.at(-1).text, /not installed/);
});
