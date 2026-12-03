import { accessSync, constants } from 'node:fs';
import { dirname } from 'node:path';
import { app, type BrowserWindow } from 'electron';
import {
  prepareDesktopEnvironment,
  terminalEnvironment,
} from '@nesvo/host/terminal-environment';
import { log } from './logging';

const bundlePath = () => {
  const match = /^(.*?\.app)(?:\/|$)/.exec(process.execPath);
  return match?.[1] ?? dirname(process.execPath);
};

const isWritable = (path: string) => {
  try {
    accessSync(path, constants.W_OK);
    return true;
  } catch {
    return false;
  }
};

const testLaunchStates = ['disk-image', 'read-only', 'installed'] as const;

export const launchLocation = () => {
  const testState = testLaunchStates.find(
    state =>
      process.env.NESVO_TEST_MODE === '1' &&
      process.env.NESVO_TEST_LAUNCH_STATE === state,
  );
  if (testState)
    return { state: testState, location: '/Volumes/Nesvo/Nesvo.app' };
  if (process.platform !== 'darwin' || !app.isPackaged)
    return { state: 'not-applicable' as const, location: null };
  const bundle = bundlePath();
  if (bundle.startsWith('/Volumes/'))
    return {
      state: isWritable(dirname(bundle))
        ? ('installed' as const)
        : ('disk-image' as const),
      location: bundle,
    };
  return {
    state: isWritable(dirname(bundle))
      ? ('installed' as const)
      : ('read-only' as const),
    location: bundle,
  };
};

export const hydrateTerminalEnvironment = async () => {
  const started = performance.now();
  try {
    const environment = await prepareDesktopEnvironment(launchLocation());
    for (const name of Object.keys(process.env))
      if (!(name in environment) && !/^NESVO_/i.test(name))
        delete process.env[name];
    Object.assign(process.env, environment);
    terminalEnvironment.reset(process.env);
    log.info(
      `Terminal environment prepared in ${Math.round(performance.now() - started)} ms.`,
    );
  } catch {
    log.warn('The terminal environment could not be prepared.');
  }
};

const WM_SETTINGCHANGE = 0x001a;
const BROADCAST_DEBOUNCE_MS = 750;

let broadcastTimer: ReturnType<typeof setTimeout> | undefined;

export const hookEnvironmentBroadcast = (
  window: BrowserWindow,
  onChange: () => void,
) => {
  if (process.platform !== 'win32') return;
  window.hookWindowMessage(WM_SETTINGCHANGE, () => {
    clearTimeout(broadcastTimer);
    broadcastTimer = setTimeout(onChange, BROADCAST_DEBOUNCE_MS);
  });
};
