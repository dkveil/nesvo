import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';

const boundaryStory = 'session-list-dialogs-and-details--scenario-sl-52';
const boundaryDiagnostic =
  'Error: Scenario gallery: rendering failed on purpose.';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await preview({
  configFile: false,
  root,
  build: { outDir: 'storybook-static' },
  preview: { host: '127.0.0.1', port: 0 },
});

try {
  const { port } = server.httpServer.address();
  const origin = `http://127.0.0.1:${port}`;
  const response = await fetch(`${origin}/index.json`);
  assert.ok(response.ok, `Storybook index returned ${response.status}`);
  const { entries } = await response.json();
  const stories = Object.values(entries).filter(
    entry => entry.type === 'story',
  );
  const catalog = stories.filter(entry => entry.title.startsWith('Catalog/'));
  const blocked = stories.filter(entry => entry.tags?.includes('blocked'));
  const registry = stories.length - catalog.length;
  assert.ok(
    registry > 0 && catalog.length > 0,
    'Expected scenario and catalog stories',
  );

  const failures = [];
  const expectedDiagnostics = new Set();
  const browser = await chromium.launch();
  try {
    const queue = stories.values();
    const workers = Array.from({ length: 3 }, async () => {
      const page = await browser.newPage();
      const errors = new Set();
      const consoleErrors = new Set();
      page.on('pageerror', error => errors.add(error.message));
      page.on('console', message => {
        if (message.type() === 'error') consoleErrors.add(message.text());
      });

      for (const story of queue) {
        errors.clear();
        consoleErrors.clear();
        try {
          const url = new URL('/iframe.html', origin);
          url.search = new URLSearchParams({ id: story.id, viewMode: 'story' });
          const result = await page.goto(url.href, { timeout: 15_000 });
          assert.ok(result?.ok(), `Preview returned ${result?.status()}`);
          await page.waitForFunction(
            id => {
              const phase = window.__STORYBOOK_PREVIEW__?.storyRenders.find(
                render => render.id === id,
              )?.phase;
              return phase === 'finished' || phase === 'errored';
            },
            story.id,
            { timeout: 15_000 },
          );
          const isErrorScreen = await page
            .locator('body.sb-show-errordisplay')
            .count();
          assert.equal(
            isErrorScreen,
            0,
            await page.locator('#error-message').textContent(),
          );
          assert.ok(
            await page.locator('#storybook-root > *').count(),
            'Empty canvas',
          );
          if (story.tags?.includes('blocked')) {
            const notice = await page
              .locator('[data-slot="status-message"]')
              .textContent();
            assert.match(notice, /^Blocked: [\w./-]+\.tsx?:\d+$/);
          }
          if (story.id === boundaryStory) {
            await page
              .getByText('Something went wrong in this window', { exact: true })
              .waitFor({ timeout: 5000 });
            for (const message of consoleErrors) {
              if (message.split('\n', 1)[0] === boundaryDiagnostic) {
                expectedDiagnostics.add(`${story.id}: ${boundaryDiagnostic}`);
                consoleErrors.delete(message);
              }
            }
          }
        } catch (error) {
          errors.add(error.message);
        }
        for (const error of consoleErrors) errors.add(error);
        if (errors.size) failures.push({ id: story.id, errors: [...errors] });
      }

      await page.close();
    });
    const outcomes = await Promise.allSettled(workers);
    for (const outcome of outcomes) {
      if (outcome.status === 'rejected') throw outcome.reason;
    }
  } finally {
    await browser.close();
  }

  console.log(
    `Rendered ${stories.length} stories (${registry} registry, including ${blocked.length} blocked, and ${catalog.length} catalog). Stories with unexpected errors: ${failures.length}.`,
  );
  for (const diagnostic of expectedDiagnostics)
    console.log(`Expected console error: ${diagnostic}`);
  for (const { id, errors } of failures.sort((a, b) =>
    a.id.localeCompare(b.id),
  )) {
    console.error(`${id}\n  ${errors.join('\n  ')}`);
  }
  if (failures.length) process.exitCode = 1;
} finally {
  await server.close();
}
