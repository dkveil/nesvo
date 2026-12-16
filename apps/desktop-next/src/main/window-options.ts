import type { BrowserWindowConstructorOptions, WebContents } from 'electron';

export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-src 'none'",
  "worker-src 'none'",
  "media-src 'none'",
  "manifest-src 'none'",
].join('; ');

export const DARK_BACKGROUND = '#000000';
const TITLE_BAR_HEIGHT = 40;
const TITLE_BAR_SYMBOL_COLOR = '#f8fafc';

const titleBarOptions = (
  platform: NodeJS.Platform,
): BrowserWindowConstructorOptions =>
  platform === 'darwin'
    ? {
        titleBarStyle: 'hiddenInset',
        trafficLightPosition: { x: 16, y: TITLE_BAR_HEIGHT / 2 - 7 },
      }
    : {
        titleBarStyle: 'hidden',
        titleBarOverlay: {
          color: '#01000000',
          symbolColor: TITLE_BAR_SYMBOL_COLOR,
          height: TITLE_BAR_HEIGHT,
        },
      };

export const windowOptions = (
  preload: string,
  platform: NodeJS.Platform,
): BrowserWindowConstructorOptions => ({
  width: 1280,
  height: 820,
  minWidth: 720,
  minHeight: 480,
  show: false,
  title: 'Nesvo Next',
  autoHideMenuBar: true,
  backgroundColor: DARK_BACKGROUND,
  ...titleBarOptions(platform),
  webPreferences: {
    preload,
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
    spellcheck: false,
    navigateOnDragDrop: false,
    safeDialogs: true,
  },
});

export const guardNavigation = (contents: WebContents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  const prevent = (event: { preventDefault: () => void }) =>
    event.preventDefault();
  contents.on('will-navigate', prevent);
  contents.on('will-redirect', prevent);
  contents.on('will-frame-navigate', prevent);
  contents.on('will-attach-webview', prevent);
};
