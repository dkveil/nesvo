import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatResetTime,
  formatTimeUntil,
  resetPending,
} from '../src/renderer/src/widgets/conversation/usage-limit-reset.ts';

const now = Date.parse('2026-12-01T10:00:00.000Z');

test('keeps resend blocked only until the reported reset', () => {
  assert.equal(resetPending('2026-12-01T12:00:00.000Z', now), true);
  assert.equal(resetPending('2026-12-01T10:00:00.000Z', now), false);
  assert.equal(resetPending('2026-12-01T09:59:59.000Z', now), false);
  assert.equal(resetPending(undefined, now), false);
});

test('describes the remaining time until the reset', () => {
  assert.equal(
    formatTimeUntil('2026-12-01T10:00:30.000Z', now),
    'in under a minute',
  );
  assert.equal(formatTimeUntil('2026-12-01T10:45:00.000Z', now), 'in 45m');
  assert.equal(formatTimeUntil('2026-12-01T12:00:00.000Z', now), 'in 2h');
  assert.equal(formatTimeUntil('2026-12-04T10:00:00.000Z', now), 'in 3d');
});

test('adds the date when the reset is on another day', () => {
  const sameDay = new Date(now + 60 * 60_000).toISOString();
  const later = '2099-01-02T03:04:05.000Z';
  assert.doesNotMatch(formatResetTime(sameDay, now), /\d{4}/);
  assert.match(formatResetTime(later, now), /2099/);
});

test('leaves out the relative time for distant resets', () => {
  assert.equal(formatTimeUntil('2099-01-02T03:04:05.000Z', now), '');
});
