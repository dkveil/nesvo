import assert from 'node:assert/strict';
import { test } from 'node:test';
import { surroundingsRequests } from '../src/surroundings-auto-decisions.ts';

test('watcher approvals include the start-with-app choice for the same definition', () => {
  const change = { target: { area: 'watchers', id: 'watcher-id' }, operation: 'update' };
  assert.deepEqual(
    surroundingsRequests(change, { kind: 'watchers', value: { startWithApp: true } })
      .map(request => request.category),
    ['watcher-command', 'watcher-start-with-app'],
  );
  assert.deepEqual(
    surroundingsRequests(change, { kind: 'watchers', value: { startWithApp: false } })
      .map(request => request.category),
    ['watcher-command'],
  );
  assert.deepEqual(surroundingsRequests({ ...change, operation: 'delete' }, null), []);
});

test('write-capable wake and profile repository approval have their own categories', () => {
  const change = { target: { area: 'external-wake', id: 'session-id' }, operation: 'update' };
  assert.equal(surroundingsRequests(change, { kind: 'external-wake', value: { writeCapable: true } })[0].risk, 'authority');
  assert.equal(surroundingsRequests(change, { kind: 'external-wake', value: { writeCapable: false } })[0].category, 'watcher-routing');
  assert.equal(
    surroundingsRequests({ target: { area: 'setup-review', id: 'github/example' } }, null)[0].category,
    'profile-repository',
  );
});
