import assert from 'node:assert/strict';
import test from 'node:test';
import { startHost, temporaryEnvironment } from './support/host-process.mjs';

test('P0-7 malformed JSON returns invalid_request and the host keeps serving', async t => {
  const { environment } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  host.raw('{broken');
  const health = await host.request('host.health', {});
  assert.equal(health.status, 'ok');
  const unmatched = host.events.find(
    event => event.type === 'unmatched-response',
  );
  assert.deepEqual(unmatched.message, {
    type: 'response',
    id: null,
    ok: false,
    error: {
      code: 'invalid_request',
      message: 'The request is not valid JSON.',
    },
  });
});

test('P0-7 an invalid envelope, unknown method and bad params return typed errors', async t => {
  const { environment } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  host.raw(JSON.stringify({ type: 'request', method: 'host.health' }));
  host.raw(JSON.stringify([1, 2, 3]));
  host.raw('42');
  const unknown = await host.send('sessions.explode', {});
  assert.equal(unknown.ok, false);
  assert.equal(unknown.error.code, 'unknown_method');
  const proto = await host.send('__proto__', {});
  assert.equal(proto.error.code, 'unknown_method');
  const params = await host.send('host.health', { extra: true });
  assert.equal(params.error.code, 'invalid_params');
  const wrongType = await host.send('host.health', 'text');
  assert.equal(wrongType.error.code, 'invalid_params');
  const health = await host.request('host.health', {});
  assert.equal(health.status, 'ok');
  const invalid = host.events.filter(
    event => event.type === 'unmatched-response',
  );
  assert.equal(invalid.length, 3);
  for (const event of invalid) {
    assert.equal(event.message.ok, false);
    assert.equal(event.message.error.code, 'invalid_request');
  }
  assert.equal(host.child.exitCode, null);
});

test('P0-7 health reports the schema version and data directory', async t => {
  const { environment, data } = temporaryEnvironment(t);
  const host = await startHost(environment, t).ready();
  const health = await host.request('host.health');
  assert.equal(health.schemaVersion >= 1, true);
  assert.equal(health.dataDirectory, data);
  assert.equal(health.pid, host.child.pid);
});
