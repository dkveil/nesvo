import { setTimeout as delay } from 'node:timers/promises';

const showAll = () =>
  window.nesvo
    ? window.nesvo.configuration.profile({ action: 'read' }).then(
        async profile => {
          if (profile.experimentalFeatures?.mode === 'all') return 'shown';
          await window.nesvo.configuration.profile({
            action: 'save',
            values: { experimentalFeatures: { mode: 'all' } },
          });
          return 'saved';
        },
        () => 'pending',
      )
    : 'pending';

export async function showExperimentalFeatures(application, timeout = 20_000) {
  const page = await application.firstWindow();
  const stop = Date.now() + timeout;
  while (Date.now() < stop) {
    const state = await page.evaluate(showAll).catch(() => 'pending');
    if (state === 'shown') return true;
    if (state === 'saved') {
      await page.reload().catch(() => undefined);
      return true;
    }
    await delay(200);
  }
  return false;
}
