import { existsSync } from 'node:fs';
import { basename, join, normalize } from 'node:path';
import { app, shell } from 'electron';

export async function retireLegacyNotificationShortcut(appId: string) {
  const programs = join(
    app.getPath('appData'),
    'Microsoft',
    'Windows',
    'Start Menu',
    'Programs',
  );
  const legacy = join(programs, 'Electron.lnk');
  const installed = join(programs, `${app.getName()}.lnk`);
  if (!existsSync(legacy) || !existsSync(installed)) return;
  const staleShortcut = shell.readShortcutLink(legacy);
  if (
    staleShortcut.appUserModelId !== appId ||
    basename(staleShortcut.target ?? '').toLowerCase() !== 'electron.exe'
  )
    return;
  const shortcut = shell.readShortcutLink(installed);
  if (
    shortcut.appUserModelId === appId &&
    normalize(shortcut.target ?? '').toLowerCase() ===
      normalize(process.execPath).toLowerCase()
  )
    await shell.trashItem(legacy);
}
