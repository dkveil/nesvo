import { accessSync, constants, statSync } from 'node:fs';
import { posix, win32 } from 'node:path';

const DEFAULT_PATHEXT = '.COM;.EXE;.BAT;.CMD';

export const windowsExtensions = (pathext: string | undefined) => {
  const extensions = (pathext || DEFAULT_PATHEXT)
    .split(';')
    .map(extension => extension.trim().toLowerCase())
    .filter(extension => /^\.[a-z0-9]+$/.test(extension));
  return extensions.length > 0
    ? [...new Set(extensions)]
    : DEFAULT_PATHEXT.toLowerCase().split(';');
};

const isRunnable = (path: string, platform: NodeJS.Platform) => {
  try {
    if (!statSync(path).isFile()) return false;
    if (platform !== 'win32') accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
};

export const executableCandidates = (
  name: string,
  directory: string,
  platform: NodeJS.Platform,
  pathext?: string,
) => {
  if (platform !== 'win32') return [posix.join(directory, name)];
  const extensions = windowsExtensions(pathext);
  const lower = name.toLowerCase();
  return extensions.some(extension => lower.endsWith(extension))
    ? [win32.join(directory, name)]
    : extensions.map(extension => win32.join(directory, name + extension));
};

export const findExecutable = (
  name: string,
  path: string,
  platform: NodeJS.Platform,
  pathext?: string,
) => {
  for (const directory of path.split(platform === 'win32' ? ';' : ':')) {
    const trimmed = directory.trim().replace(/^"(.*)"$/, '$1');
    if (!trimmed) continue;
    for (const candidate of executableCandidates(
      name,
      trimmed,
      platform,
      pathext,
    ))
      if (isRunnable(candidate, platform)) return candidate;
  }
  return null;
};
