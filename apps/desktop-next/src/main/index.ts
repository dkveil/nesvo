import { join } from 'node:path';
import { BrowserWindow, app, session } from 'electron';
import { CONNECTION_CHANNEL, EVENT_CHANNEL } from '../shared/connection.ts';
import { createHostConnection, hostEntryPath } from './host-connection.ts';
import { registerIpc } from './ipc.ts';
import { guardNavigation, windowOptions } from './window-options.ts';

let window: BrowserWindow | null = null;
const contents = () =>
  window && !window.isDestroyed() ? window.webContents : null;

const hostEnvironment = () => {
  const environment = { ...process.env };
  delete environment.ELECTRON_RUN_AS_NODE;
  return environment;
};

const host = createHostConnection({
  entry: hostEntryPath(import.meta.dirname),
  environment: hostEnvironment(),
  onState: state => contents()?.send(CONNECTION_CHANNEL, state),
  onEvent: event => contents()?.send(EVENT_CHANNEL, event),
});

const createWindow = () => {
  window = new BrowserWindow(
    windowOptions(
      join(import.meta.dirname, '../preload/index.cjs'),
      process.platform,
    ),
  );
  guardNavigation(window.webContents);
  window.once('ready-to-show', () => {
    if (process.env.NESVO_NEXT_SMOKE !== '1') window?.show();
  });
  window.on('closed', () => {
    window = null;
  });
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL)
    void window.loadURL(process.env.ELECTRON_RENDERER_URL);
  else
    void window.loadFile(join(import.meta.dirname, '../renderer/index.html'));
};

app.on('web-contents-created', (_event, created) => guardNavigation(created));

void app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_c, _p, callback) =>
    callback(false),
  );
  session.defaultSession.setPermissionCheckHandler(() => false);
  registerIpc(contents, host);
  host.start();
  createWindow();
});

app.on('window-all-closed', () => app.quit());

let quitting = false;
app.on('before-quit', event => {
  if (quitting) return;
  event.preventDefault();
  quitting = true;
  void host.stop().finally(() => app.quit());
});
