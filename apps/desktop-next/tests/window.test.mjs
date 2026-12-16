import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  CONTENT_SECURITY_POLICY,
  guardNavigation,
  windowOptions,
} from '../src/main/window-options.ts';

const directives = policy =>
  new Map(
    policy
      .split(';')
      .map(part => part.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...sources]) => [name, sources]),
  );

const OLD_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self'; object-src 'none'; base-uri 'none'";

test('P0-5 the window uses sandbox, context isolation and no Node integration', () => {
  for (const platform of ['darwin', 'linux', 'win32']) {
    const { webPreferences } = windowOptions('/preload.cjs', platform);
    assert.equal(webPreferences.sandbox, true);
    assert.equal(webPreferences.contextIsolation, true);
    assert.equal(webPreferences.nodeIntegration, false);
    assert.equal(webPreferences.nodeIntegrationInWorker, false);
    assert.equal(webPreferences.nodeIntegrationInSubFrames, false);
    assert.equal(webPreferences.webSecurity, true);
    assert.equal(webPreferences.webviewTag, false);
    assert.equal(webPreferences.allowRunningInsecureContent, false);
    assert.equal(webPreferences.preload, '/preload.cjs');
  }
});

test('P0-5 the CSP is at least as strict as the old desktop policy', () => {
  const html = readFileSync(
    resolve(import.meta.dirname, '../src/renderer/index.html'),
    'utf8',
  );
  const meta = html.match(
    /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/,
  );
  assert.ok(meta);
  assert.equal(meta[1], CONTENT_SECURITY_POLICY);
  const next = directives(CONTENT_SECURITY_POLICY);
  const fallback = next.get('default-src');
  for (const [name, sources] of directives(OLD_POLICY)) {
    const allowed = next.get(name) ?? fallback;
    for (const source of allowed)
      assert.ok(
        sources.includes(source) || source === "'none'",
        `${name} allows ${source}, which the old policy did not`,
      );
  }
  assert.deepEqual(next.get('default-src'), ["'none'"]);
  assert.deepEqual(next.get('script-src'), ["'self'"]);
});

test('P0-5 navigation, redirects, webviews and window.open are denied', () => {
  const handlers = new Map();
  let openHandler;
  guardNavigation({
    setWindowOpenHandler: handler => {
      openHandler = handler;
    },
    on: (name, handler) => handlers.set(name, handler),
  });
  assert.deepEqual(openHandler({ url: 'https://example.com' }), {
    action: 'deny',
  });
  for (const name of [
    'will-navigate',
    'will-redirect',
    'will-frame-navigate',
    'will-attach-webview',
  ]) {
    let prevented = false;
    handlers.get(name)({ preventDefault: () => (prevented = true) });
    assert.equal(prevented, true, name);
  }
});
