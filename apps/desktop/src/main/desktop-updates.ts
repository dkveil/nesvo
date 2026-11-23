import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { join } from 'node:path';
import { app, autoUpdater as nativeUpdater } from 'electron';
import electronUpdater from 'electron-updater';
import type { DesktopUpdateStatus } from '@nesvo/contracts';
import { log } from './logging';
import { releaseChannel } from './update-channel';

const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

export function desktopUpdates(
  smokeTest: boolean,
  publish: (status: DesktopUpdateStatus) => void,
) {
  const supported =
    process.platform === 'win32' || process.platform === 'darwin';
  const disabled =
    !app.isPackaged ||
    smokeTest ||
    process.env.NESVO_DISABLE_UPDATES === '1' ||
    !supported;
  const file = join(app.getPath('userData'), 'desktop-updates.json');
  let automaticDownload = true;
  try {
    automaticDownload = JSON.parse(readFileSync(file, 'utf8')) !== false;
  } catch {
    automaticDownload = true;
  }
  let status: DesktopUpdateStatus = {
    phase: disabled ? 'disabled' : 'idle',
    automaticDownload,
  };
  const updater = disabled ? undefined : electronUpdater.autoUpdater;
  let interval: NodeJS.Timeout | undefined;
  let stopping = false;
  const change = (patch: Partial<DesktopUpdateStatus>) => {
    status = { ...status, ...patch };
    publish(status);
  };
  const fail = (detail: string, retry?: DesktopUpdateStatus['retry']) => {
    log.warn(detail);
    change({ phase: 'error', detail, retry, downloadPercent: undefined });
  };
  const installationFailed = () =>
    fail('Quit and reopen Nesvo to try installing the update again.');
  if (updater) {
    updater.allowPrerelease = releaseChannel(app.getVersion()) === 'preview';
    updater.allowDowngrade = false;
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = true;
    updater.logger = null;
    updater.on('error', () => {
      if (status.phase === 'restarting') installationFailed();
    });
    updater.on('download-progress', ({ percent }) => {
      if (
        stopping ||
        status.phase !== 'downloading' ||
        !Number.isFinite(percent)
      )
        return;
      const downloadPercent = Math.floor(Math.max(0, Math.min(100, percent)));
      if (downloadPercent !== status.downloadPercent)
        change({ downloadPercent });
    });
  }

  const download = async () => {
    const canDownload =
      status.phase === 'available' || status.retry === 'download';
    if (!updater || stopping || !canDownload) return;
    change({
      phase: 'downloading',
      detail: undefined,
      retry: undefined,
      downloadPercent: undefined,
    });
    const stage = new AbortController();
    try {
      const staged =
        process.platform === 'darwin'
          ? once(nativeUpdater, 'update-downloaded', { signal: stage.signal })
          : undefined;
      await Promise.all([staged, updater.downloadUpdate()]);
      if (!stopping) change({ phase: 'ready', downloadPercent: undefined });
    } catch {
      if (!stopping) fail('Nesvo could not download the update.', 'download');
    } finally {
      stage.abort();
    }
  };

  const check = async () => {
    if (
      !updater ||
      stopping ||
      ['checking', 'downloading', 'ready', 'restarting'].includes(status.phase)
    )
      return;
    change({
      phase: 'checking',
      availableVersion: undefined,
      detail: undefined,
      retry: undefined,
    });
    try {
      const result = await updater.checkForUpdates();
      if (stopping) return;
      const checkedAt = new Date().toISOString();
      if (!result?.isUpdateAvailable) {
        change({ phase: 'current', checkedAt });
        return;
      }
      change({
        phase: 'available',
        availableVersion: result.updateInfo.version,
        checkedAt,
      });
      if (status.automaticDownload) await download();
    } catch {
      if (!stopping) fail('Nesvo could not check for updates.', 'check');
    }
  };

  return {
    status: () => status,
    start: () => {
      if (!updater || interval || stopping) return;
      interval = setInterval(() => void check(), CHECK_INTERVAL_MS);
      void check();
    },
    stop: () => {
      stopping = true;
      clearInterval(interval);
      if (updater && status.phase !== 'ready' && status.phase !== 'restarting')
        updater.autoInstallOnAppQuit = false;
    },
    check,
    download,
    setAutomaticDownload: (enabled: boolean) => {
      if (!updater || stopping) return;
      try {
        writeFileSync(`${file}.tmp`, JSON.stringify(enabled));
        renameSync(`${file}.tmp`, file);
      } catch {
        throw new Error('The update preference could not be saved.');
      }
      change({ automaticDownload: enabled });
      if (enabled && status.phase === 'available') void download();
    },
    requestRestart: () => {
      if (!updater || stopping || status.phase !== 'ready') return false;
      change({ phase: 'restarting' });
      return true;
    },
    install: () => {
      try {
        updater?.quitAndInstall(true, true);
      } catch {
        installationFailed();
      }
    },
    cancelInstallation: () => {
      if (updater) updater.autoInstallOnAppQuit = false;
    },
  };
}
