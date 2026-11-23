import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { autoDecideSurroundings } from '../src/surroundings-auto-decisions.ts';
import { resolveSurroundingsDecision } from '../src/surroundings-decisions.ts';

const pending = (target, classification, source = { kind: 'device', deviceId: randomUUID(), name: 'Agent' }) => ({
  id: randomUUID(),
  revision: 1,
  status: 'pending',
  target,
  classification,
  source,
});

const recorder = draft => {
  const decisions = [];
  return {
    decisions,
    configuration: {
      draft: () => draft,
      decide: async (input, actor) => decisions.push({ input, actor }),
    },
  };
};

test('surroundings decisions ask by default and keep proposals pending', async () => {
  assert.equal(
    resolveSurroundingsDecision({ category: 'watcher-command', scope: 'x', risk: 'authority' }),
    'ask',
  );
  const { configuration, decisions } = recorder(null);
  await autoDecideSurroundings(
    pending({ area: 'watchers', id: randomUUID() }, 'authority'),
    configuration,
    resolveSurroundingsDecision,
  );
  assert.deepEqual(decisions, []);
});

test('an allow answer accepts watcher, wake and profile repository proposals as the system', async () => {
  const asked = [];
  const allow = request => (asked.push(request), 'allow');
  const watcher = recorder({ kind: 'watchers', value: { startWithApp: true } });
  const change = pending({ area: 'watchers', id: randomUUID() }, 'authority');
  await autoDecideSurroundings(change, watcher.configuration, allow);
  assert.deepEqual(
    asked.map(request => request.category),
    ['watcher-command', 'watcher-start-with-app'],
  );
  assert.equal(watcher.decisions[0].actor, 'system');
  assert.equal(watcher.decisions[0].input.decision, 'accept');
  assert.equal(watcher.decisions[0].input.confirmAuthority, true);
  const repeated = recorder({ kind: 'watchers', value: {} });
  await autoDecideSurroundings(change, repeated.configuration, allow);
  assert.equal(repeated.decisions[0].input.actionId, watcher.decisions[0].input.actionId);

  asked.length = 0;
  const wake = recorder({ kind: 'external-wake', value: { writeCapable: true } });
  await autoDecideSurroundings(pending({ area: 'external-wake', id: randomUUID() }, 'authority'), wake.configuration, allow);
  assert.deepEqual(asked.map(request => request.category), ['watcher-write-wake']);

  asked.length = 0;
  const repository = recorder(null);
  await autoDecideSurroundings(
    pending({ area: 'setup-review', id: 'github/nesvo' }, 'review', { kind: 'system', source: 'setup-profile' }),
    repository.configuration,
    allow,
  );
  assert.deepEqual(asked.map(request => request.category), ['profile-repository']);
  assert.equal(repository.decisions.length, 1);

  const mixed = recorder({ kind: 'watchers', value: { startWithApp: true } });
  await autoDecideSurroundings(
    pending({ area: 'watchers', id: randomUUID() }, 'authority'),
    mixed.configuration,
    request => (request.category === 'watcher-command' ? 'allow' : 'ask'),
  );
  assert.deepEqual(mixed.decisions, []);

  const owner = recorder(null);
  await autoDecideSurroundings(
    pending({ area: 'watchers', id: randomUUID() }, 'authority', { kind: 'owner' }),
    owner.configuration,
    allow,
  );
  assert.deepEqual(owner.decisions, []);
});
