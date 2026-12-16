import assert from 'node:assert/strict';
import { join } from 'node:path';
import test from 'node:test';
import { startHost, temporaryEnvironment } from './support/host-process.mjs';
import { createSession } from './support/sessions.mjs';

const statusOf = async (t, extra = {}) => {
  const { environment } = temporaryEnvironment(t);
  const host = await startHost({ ...environment, ...extra }, t).ready();
  const { providers } = await host.request('providers.status');
  return Object.fromEntries(providers.map(entry => [entry.provider, entry]));
};

test('P1-1 provider status reports installed, version and signed-in state', async t => {
  const status = await statusOf(t);
  assert.deepEqual(
    [
      status.claude.state,
      status.claude.installed,
      status.claude.version,
      status.claude.signedIn,
    ],
    ['ready', true, '2.1.328', true],
  );
  assert.deepEqual(
    [
      status.codex.state,
      status.codex.installed,
      status.codex.version,
      status.codex.signedIn,
    ],
    ['ready', true, '0.156.0', true],
  );
});

test('P1-1 a signed-out provider is reported as signed out, not unavailable', async t => {
  const status = await statusOf(t, { NESVO_NEXT_FIXTURE_AUTH: 'signed-out' });
  for (const provider of ['claude', 'codex']) {
    assert.equal(status[provider].state, 'signed-out');
    assert.equal(status[provider].installed, true);
    assert.equal(status[provider].signedIn, false);
    assert.ok(status[provider].version);
    assert.match(status[provider].detail, /login/);
  }
});

test('P1-1 a missing CLI is reported as not installed', async t => {
  const { root } = temporaryEnvironment(t);
  const status = await statusOf(t, {
    NESVO_NEXT_CLAUDE_EXECUTABLE: join(root, 'missing', 'claude'),
    NESVO_NEXT_CODEX_EXECUTABLE: join(root, 'missing', 'codex'),
  });
  for (const provider of ['claude', 'codex']) {
    assert.equal(status[provider].state, 'not-installed');
    assert.equal(status[provider].installed, false);
    assert.equal(status[provider].version, null);
    assert.equal(status[provider].signedIn, null);
    assert.match(status[provider].detail, /Install/);
  }
});

test('P1-1 an unverifiable sign-in is reported as unavailable, distinct from signed out', async t => {
  const status = await statusOf(t, { NESVO_NEXT_FIXTURE_AUTH: 'broken' });
  for (const provider of ['claude', 'codex']) {
    assert.equal(status[provider].state, 'unavailable');
    assert.equal(status[provider].installed, true);
    assert.equal(status[provider].signedIn, null);
  }
});

test('P1-2 the catalog offers only reported models and efforts and marks the defaults', async t => {
  const { environment } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  const claude = await host.request('providers.catalog', {
    provider: 'claude',
  });
  assert.deepEqual(
    claude.models.map(model => model.id),
    ['default', 'opus', 'sonnet', 'haiku'],
  );
  assert.equal(claude.defaultModel, 'default');
  assert.deepEqual(
    claude.models.filter(model => model.isDefault).map(model => model.id),
    ['default'],
  );
  const opus = claude.models.find(model => model.id === 'opus');
  assert.deepEqual(
    opus.efforts.map(effort => effort.id),
    ['low', 'medium', 'high', 'xhigh', 'max'],
  );
  assert.equal(opus.defaultEffort, 'high');
  assert.deepEqual(
    claude.models.find(model => model.id === 'haiku').efforts,
    [],
  );
  const codex = await host.request('providers.catalog', { provider: 'codex' });
  assert.deepEqual(
    codex.models.map(model => model.id),
    ['fixture-codex', 'fixture-codex-mini'],
  );
  assert.equal(codex.defaultModel, 'fixture-codex');
  assert.deepEqual(
    codex.models.map(model => [
      model.id,
      model.isDefault,
      model.defaultEffort,
      model.efforts.map(effort => effort.id),
    ]),
    [
      ['fixture-codex', true, 'medium', ['low', 'medium', 'high']],
      ['fixture-codex-mini', false, 'low', ['low', 'medium']],
    ],
  );
});

test('P1-2 a model or effort the provider did not report is refused', async t => {
  const { environment, workspace } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  const cases = [
    ['claude', { model: 'claude-made-up' }],
    ['claude', { model: 'haiku', effort: 'low' }],
    ['claude', { model: 'opus', effort: 'turbo' }],
    ['codex', { model: 'fixture-codex-hidden' }],
    ['codex', { model: 'fixture-codex-mini', effort: 'high' }],
  ];
  for (const [provider, extra] of cases)
    await assert.rejects(
      createSession(host, workspace, provider, 'Hello', extra),
      error => error.code === 'invalid_model',
    );
  assert.deepEqual((await host.request('sessions.list')).sessions, []);
});

test('P1-2 a provider that is not ready refuses a new session with its reason', async t => {
  const { environment, workspace } = temporaryEnvironment(t);
  const host = await startHost(
    { ...environment, NESVO_NEXT_FIXTURE_AUTH: 'signed-out' },
    t,
  ).ready();
  for (const provider of ['claude', 'codex'])
    await assert.rejects(
      createSession(host, workspace, provider, 'Hello'),
      error =>
        error.code === 'provider_unavailable' && /login/.test(error.message),
    );
});
