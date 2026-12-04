import assert from 'node:assert/strict';
import test from 'node:test';
import {
  creationMode,
  cycleModeChoice,
  modeChoice,
  offeredChoices,
} from '../src/renderer/src/features/session-mode/mode-choices.ts';
import {
  hasCodexBrowserServer,
  sessionBrowser,
} from '../src/renderer/src/features/new-thread/session-browser.ts';

const cycle = (provider, offered, start, steps) => {
  const seen = [start];
  for (let step = 0; step < steps; step += 1)
    seen.push(cycleModeChoice(provider, offered, seen.at(-1)));
  return seen;
};

test('cycles Claude Code through Plan, Supervised and Accept edits', () => {
  const offered = offeredChoices(
    ['read-only', 'supervised', 'accept-edits', 'auto'],
    true,
  );
  assert.deepEqual(offered, [
    'plan',
    'read-only',
    'supervised',
    'accept-edits',
    'auto',
  ]);
  assert.deepEqual(cycle('Claude Code', offered, 'plan', 3), [
    'plan',
    'supervised',
    'accept-edits',
    'plan',
  ]);
  assert.equal(cycleModeChoice('Claude Code', offered, 'auto'), 'plan');
  assert.equal(cycleModeChoice('Claude Code', offered, 'read-only'), 'plan');
});

test('cycles Codex through Plan, Read-only, Workspace edits and Full access when allowed', () => {
  const offered = offeredChoices(
    ['read-only', 'supervised', 'full-access'],
    true,
  );
  assert.deepEqual(cycle('Codex', offered, 'plan', 4), [
    'plan',
    'read-only',
    'supervised',
    'full-access',
    'plan',
  ]);
  assert.deepEqual(
    cycle(
      'Codex',
      offeredChoices(['read-only', 'supervised'], true),
      'plan',
      3,
    ),
    ['plan', 'read-only', 'supervised', 'plan'],
  );
});

test('skips Plan when the computer cannot plan', () => {
  const offered = offeredChoices(
    ['read-only', 'supervised', 'accept-edits'],
    false,
  );
  assert.deepEqual(cycle('Claude Code', offered, 'supervised', 2), [
    'supervised',
    'accept-edits',
    'supervised',
  ]);
  assert.equal(
    cycleModeChoice(
      'Claude Code',
      offeredChoices(['read-only'], false),
      'read-only',
    ),
    'read-only',
  );
});

test('maps Plan to a read-only plan-first session and modes to themselves', () => {
  assert.deepEqual(creationMode('plan'), {
    mode: 'read-only',
    planFirst: true,
  });
  assert.deepEqual(creationMode('accept-edits'), {
    mode: 'accept-edits',
    planFirst: false,
  });
  assert.equal(modeChoice('read-only', true), 'plan');
  assert.equal(modeChoice('supervised', false), 'supervised');
});

const claude = (browser, overrides = {}) =>
  sessionBrowser({
    provider: 'Claude Code',
    capable: true,
    workflow: false,
    claudeBrowser: browser,
    ...overrides,
  });

test('turns the browser on by default only when the session can use it', () => {
  assert.deepEqual(claude({ status: 'supported' }), {
    enabled: true,
    reason: '',
  });
  const unsupported = claude({
    status: 'unsupported',
    reason: 'The Claude Code browser extension is not installed.',
  });
  assert.equal(unsupported.enabled, false);
  assert.match(unsupported.reason, /extension is not installed/);
  assert.equal(claude(null).enabled, false);
  assert.equal(
    claude({ status: 'supported' }, { capable: false }).enabled,
    false,
  );
  assert.equal(
    claude({ status: 'supported' }, { workflow: true }).enabled,
    false,
  );
});

test('uses a configured Codex browser MCP server', () => {
  const codex = codexBrowserServer =>
    sessionBrowser({
      provider: 'Codex',
      capable: true,
      workflow: false,
      codexBrowserServer,
    });
  assert.equal(codex(true).enabled, true);
  assert.match(codex(false).reason, /no browser MCP server/);
  assert.match(codex(null).reason, /Checking/);
  const server = (name, scope = 'user', problem = null) => ({
    key: name,
    name,
    scope,
    transport: 'stdio',
    summary: null,
    fingerprint: null,
    problem,
  });
  const list = servers => ({ provider: 'Codex', servers, issues: [] });
  assert.equal(hasCodexBrowserServer(list([server('chrome-devtools')])), true);
  assert.equal(hasCodexBrowserServer(list([server('github')])), false);
  assert.equal(
    hasCodexBrowserServer(list([server('chrome-devtools', 'project')])),
    false,
  );
  assert.equal(
    hasCodexBrowserServer(list([server('browser', 'user', 'Not found')])),
    false,
  );
});
