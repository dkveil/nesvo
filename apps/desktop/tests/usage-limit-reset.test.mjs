import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatResetTime,
  resetPending,
  showsCountdown,
} from '../src/renderer/src/widgets/conversation/usage-limit-reset.ts';

const now = Date.parse('2026-12-01T10:00:00.000Z');

test('keeps resend blocked only until the reported reset', () => {
  assert.equal(resetPending('2026-12-01T12:00:00.000Z', now), true);
  assert.equal(resetPending('2026-12-01T10:00:00.000Z', now), false);
  assert.equal(resetPending('2026-12-01T09:59:59.000Z', now), false);
  assert.equal(resetPending(undefined, now), false);
});

test('counts down only to a reset within a month', () => {
  assert.equal(showsCountdown('2026-12-01T10:00:30.000Z', now), true);
  assert.equal(showsCountdown('2026-12-04T10:00:00.000Z', now), true);
  assert.equal(showsCountdown('2026-12-01T09:59:00.000Z', now), false);
  assert.equal(showsCountdown('2099-01-02T03:04:05.000Z', now), false);
});

test('adds the date when the reset is on another day', () => {
  const sameDay = new Date(now + 60 * 60_000).toISOString();
  const later = '2099-01-02T03:04:05.000Z';
  assert.doesNotMatch(formatResetTime(sameDay, now), /\d{4}/);
  assert.match(formatResetTime(later, now), /2099/);
});
