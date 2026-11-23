import assert from 'node:assert/strict';
import { test } from 'node:test';
import { releaseChannel } from '../src/main/update-channel.ts';

test('only prerelease builds opt into prerelease updates', () => {
  assert.equal(releaseChannel('0.0.1-alpha.4'), 'preview');
  assert.equal(releaseChannel('1.0.0-beta.1+windows'), 'preview');
  assert.equal(releaseChannel('1.0.0'), 'stable');
  assert.equal(releaseChannel('1.0.0+build-preview'), 'stable');
});
