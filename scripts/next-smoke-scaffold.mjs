import assert from 'node:assert/strict';
import {
  launch,
  startStandaloneHost,
  step,
  temporaryProfile,
} from './next-smoke-support.mjs';

export const smokeWindowSettings = async () => {
  const profile = temporaryProfile();
  const { app, page } = await launch(profile.environment);
  try {
    await step(
      'P0-6 the desktop starts the host and reads its health',
      async () => {
        await page.getByText('Connected to the host').waitFor();
        const health = await page.evaluate(() =>
          window.nesvoNext.host.health({}),
        );
        assert.equal(health.status, 'ok');
        assert.equal(health.dataDirectory, profile.data);
      },
    );
    await step(
      'P0-5 the window runs with the 2.8 security settings',
      async () => {
        const preferences = await app.evaluate(({ BrowserWindow }) => {
          const [window] = BrowserWindow.getAllWindows();
          const options = window.webContents.getLastWebPreferences();
          return {
            sandbox: options.sandbox,
            contextIsolation: options.contextIsolation,
            nodeIntegration: options.nodeIntegration,
            nodeIntegrationInSubFrames: options.nodeIntegrationInSubFrames,
            webSecurity: options.webSecurity,
            webviewTag: options.webviewTag,
          };
        });
        assert.deepEqual(preferences, {
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
          nodeIntegrationInSubFrames: false,
          webSecurity: true,
          webviewTag: false,
        });
        const renderer = await page.evaluate(() => ({
          require: typeof globalThis.require,
          process: typeof globalThis.process,
          api: Object.keys(window.nesvoNext).sort(),
          csp: document
            .querySelector('meta[http-equiv="Content-Security-Policy"]')
            ?.getAttribute('content'),
        }));
        assert.equal(renderer.require, 'undefined');
        assert.equal(renderer.process, 'undefined');
        assert.ok(!renderer.api.includes('invoke'));
        assert.ok(!renderer.api.includes('send'));
        assert.match(renderer.csp, /default-src 'none'/);
        assert.match(renderer.csp, /script-src 'self'(;|$)/);
      },
    );
    await step(
      'P0-5 inline scripts, remote images, navigation and window.open are denied',
      async () => {
        const startUrl = page.url();
        const result = await page.evaluate(async () => {
          const violations = [];
          document.addEventListener('securitypolicyviolation', event =>
            violations.push(event.effectiveDirective),
          );
          const script = document.createElement('script');
          script.textContent = 'window.__inlineRan = true;';
          document.head.appendChild(script);
          const image = new Image();
          const loaded = await new Promise(resolve => {
            image.onload = () => resolve(true);
            image.onerror = () => resolve(false);
            image.src = 'https://example.com/pixel.png';
          });
          const opened = window.open('https://example.com/');
          await new Promise(resolve => setTimeout(resolve, 50));
          return {
            inline: window.__inlineRan === true,
            loaded,
            opened: opened !== null,
            violations: [...new Set(violations)].sort(),
          };
        });
        assert.deepEqual(result, {
          inline: false,
          loaded: false,
          opened: false,
          violations: ['img-src', 'script-src-elem'],
        });
        await page.evaluate(() => {
          window.location.href = 'https://example.com/';
        });
        await page.waitForTimeout(500);
        assert.equal(page.url(), startUrl);
        const windows = await app.evaluate(
          ({ BrowserWindow }) => BrowserWindow.getAllWindows().length,
        );
        assert.equal(windows, 1);
      },
    );
  } finally {
    await app.close();
    profile.remove();
  }
};

export const smokeConnectionError = async () => {
  const profile = temporaryProfile();
  const blocker = startStandaloneHost(profile.environment);
  await blocker.ready();
  const { app, page } = await launch(profile.environment);
  try {
    await step(
      'P0-6 an unavailable host shows a connection error',
      async () => {
        const alert = page.getByRole('alert');
        await alert.getByText("Can't connect to the Nesvo Next host").waitFor();
        await alert.getByText(/already owns the data directory/).waitFor();
      },
    );
    await step('P0-6 Retry connects once the host is available', async () => {
      await blocker.stop();
      await page.getByRole('button', { name: 'Retry' }).click();
      await page.getByText('Connected to the host').waitFor();
    });
  } finally {
    await app.close();
    await blocker.stop().catch(() => {});
    profile.remove();
  }
};
