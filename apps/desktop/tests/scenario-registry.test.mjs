import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';

const desktop = fileURLToPath(new URL('..', import.meta.url));
const requireDesktop = createRequire(
  new URL('../package.json', import.meta.url),
);
const load = name => import(pathToFileURL(requireDesktop.resolve(name)).href);

const FIXED_NOW = Date.parse('2026-11-30T15:00:00.000Z');
const SOURCE_LOCATION = /\.tsx?:\d+/;
const PAGE = '/scenario-registry-smoke.html';
const ENTRY = 'virtual:scenario-registry-smoke';
const RESOLVED_ENTRY = `\0${ENTRY}`;
const SETTLE_MS = 30;

const entryModule = `
import { Component, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { scenarioRegistry, createScenarioContext } from '@/widgets/scenario-registry/registry';
import { ScenarioProviders } from '@/widgets/scenario-registry/scenario-providers';
import { createPreloadRecorder, installScenarioPreload } from '@/widgets/scenario-registry/fixtures/preload-recorder';

class Boundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    this.props.onError(error);
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}

const recorder = createPreloadRecorder();
installScenarioPreload(recorder);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const context = createScenarioContext(${FIXED_NOW});
const results = [];
let current = null;
addEventListener('error', event => current?.errors.push(String(event.message)));
for (const entry of scenarioRegistry) {
  if ('blocked' in entry) {
    results.push({ id: entry.id, blocked: entry.blocked, errors: [] });
    continue;
  }
  recorder.take();
  current = { id: entry.id, errors: [], preload: [] };
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  try {
    flushSync(() =>
      root.render(
        createElement(
          ScenarioProviders,
          null,
          createElement(
            Boundary,
            { onError: error => current.errors.push(String(error?.message ?? error)) },
            entry.render(context),
          ),
        ),
      ),
    );
    await pause(${SETTLE_MS});
  } catch (error) {
    current.errors.push(String(error?.message ?? error));
  }
  root.unmount();
  container.remove();
  current.preload = recorder.take();
  results.push(current);
}
window.__scenarioResults = results;
`;

const smokePlugin = () => ({
  name: 'scenario-registry-smoke',
  resolveId: id => (id === ENTRY ? RESOLVED_ENTRY : null),
  load: id => (id === RESOLVED_ENTRY ? entryModule : null),
  configureServer: server => {
    server.middlewares.use(async (request, response, next) => {
      if (request.url !== PAGE) return next();
      const html = await server.transformIndexHtml(
        PAGE,
        `<!doctype html><html class="dark"><head><meta charset="UTF-8" /></head><body><script type="module" src="/@id/${ENTRY}"></script></body></html>`,
      );
      response.setHeader('content-type', 'text/html');
      response.end(html);
    });
  },
});

test('every scenario registry entry renders or names its blocking source', async t => {
  const { createServer } = await load('vite');
  const react = (await load('@vitejs/plugin-react')).default;
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    root: `${desktop}src/renderer`,
    resolve: { alias: { '@': `${desktop}src/renderer/src` } },
    plugins: [react(), smokePlugin()],
    server: { port: 0, strictPort: false, hmr: false },
  });
  await server.listen();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(
      `${server.resolvedUrls.local[0].replace(/\/$/, '')}${PAGE}`,
    );
    await page.waitForFunction(() => !!window.__scenarioResults, null, {
      timeout: 120_000,
    });
    const results = await page.evaluate(() => window.__scenarioResults);
    const ids = results.map(result => result.id);
    assert.ok(results.length > 0);
    assert.equal(new Set(ids).size, ids.length, 'scenario IDs are unique');
    for (const result of results.filter(item => item.blocked))
      assert.match(
        result.blocked,
        SOURCE_LOCATION,
        `${result.id} names a file`,
      );
    for (const result of results.filter(item => item.preload?.length))
      t.diagnostic(
        `${result.id} reads window.nesvo: ${result.preload.join(', ')}`,
      );
    assert.deepEqual(
      results
        .filter(result => result.errors.length)
        .map(result => `${result.id}: ${result.errors.join(' | ')}`),
      [],
    );
  } finally {
    await browser.close();
    await server.close();
  }
});
