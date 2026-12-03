import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ShellKind } from '@nesvo/contracts';

export const POSIX_FALLBACK_DIRECTORIES = [
  '/opt/homebrew/bin',
  '/opt/homebrew/sbin',
  '/usr/local/bin',
  '/usr/local/sbin',
  '/home/linuxbrew/.linuxbrew/bin',
  '/snap/bin',
  '~/.local/bin',
  '~/bin',
  '~/.local/share/mise/shims',
  '~/.asdf/shims',
  '~/.volta/bin',
  '~/.nodenv/shims',
  '~/.pyenv/shims',
  '~/.rbenv/shims',
  '~/.bun/bin',
  '~/.cargo/bin',
  '~/.deno/bin',
  '~/go/bin',
  '/usr/bin',
  '/bin',
  '/usr/sbin',
  '/sbin',
] as const;

export const WINDOWS_FALLBACK_DIRECTORIES = [
  '%APPDATA%\\npm',
  '%LOCALAPPDATA%\\Programs\\nodejs',
  '%LOCALAPPDATA%\\Volta\\bin',
  '%LOCALAPPDATA%\\pnpm',
  '%USERPROFILE%\\.local\\bin',
  '%USERPROFILE%\\.bun\\bin',
  '%USERPROFILE%\\scoop\\shims',
  '%NVM_SYMLINK%',
  '%USERPROFILE%\\.cargo\\bin',
  '%ProgramFiles%\\Git\\cmd',
  '%ProgramFiles%\\GitHub CLI',
] as const;

export const SHELL_PROFILE_FILES: Readonly<Record<ShellKind, readonly string[]>> =
  {
    zsh: ['.zshenv', '.zprofile', '.zshrc', '.zlogin'],
    bash: ['.bash_profile', '.bash_login', '.profile', '.bashrc'],
    sh: ['.profile'],
    fish: ['.config/fish/config.fish'],
    nushell: [
      '.config/nushell/env.nu',
      '.config/nushell/config.nu',
      '.config/nushell/login.nu',
      'Library/Application Support/nushell/env.nu',
      'Library/Application Support/nushell/config.nu',
      'Library/Application Support/nushell/login.nu',
    ],
    powershell: [
      'Documents/PowerShell/Microsoft.PowerShell_profile.ps1',
      'Documents/PowerShell/profile.ps1',
      'Documents/WindowsPowerShell/Microsoft.PowerShell_profile.ps1',
      'Documents/WindowsPowerShell/profile.ps1',
      '.config/powershell/Microsoft.PowerShell_profile.ps1',
    ],
    'git-bash': ['.bash_profile', '.bash_login', '.profile', '.bashrc'],
    cmd: [],
    other: ['.profile'],
  };

export const WATCHED_PROFILE_FILES = [
  '.zshrc',
  '.zprofile',
  '.zshenv',
  '.zlogin',
  '.bash_profile',
  '.bashrc',
  '.profile',
  '.config/fish/config.fish',
] as const;

export const profileFilesFor = (
  kind: ShellKind | null,
  home: string,
  environment: Readonly<Record<string, string | undefined>>,
) => {
  const zshRoot = environment.ZDOTDIR || home;
  const names = new Set<string>([
    ...WATCHED_PROFILE_FILES.map(name =>
      name.startsWith('.zsh') ? join(zshRoot, name) : join(home, name),
    ),
    ...(kind ? SHELL_PROFILE_FILES[kind] : []).map(name =>
      kind === 'zsh' ? join(zshRoot, name) : join(home, name),
    ),
  ]);
  return [...names];
};

const isDirectory = (path: string) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

const nvmDefaultBin = (home: string) => {
  const root = join(home, '.nvm');
  try {
    const alias = readFileSync(join(root, 'alias', 'default'), 'utf8').trim();
    const versions = readdirSync(join(root, 'versions', 'node'));
    const wanted = alias.replace(/^v/, '');
    const match = versions
      .filter(version => version.replace(/^v/, '').startsWith(wanted))
      .sort((left, right) =>
        right.localeCompare(left, undefined, { numeric: true }),
      )[0];
    return match ? [join(root, 'versions', 'node', match, 'bin')] : [];
  } catch {
    return [];
  }
};

const expandWindows = (
  template: string,
  environment: Readonly<Record<string, string | undefined>>,
) => {
  let missing = false;
  const value = template.replace(/%([^%]+)%/g, (_, name: string) => {
    const key = Object.keys(environment).find(
      candidate => candidate.toUpperCase() === name.toUpperCase(),
    );
    const resolved = key ? environment[key] : undefined;
    if (!resolved) missing = true;
    return resolved ?? '';
  });
  return missing ? null : value;
};

export const fallbackDirectories = (
  platform: NodeJS.Platform,
  home: string,
  environment: Readonly<Record<string, string | undefined>>,
): string[] => {
  if (platform === 'win32')
    return WINDOWS_FALLBACK_DIRECTORIES.flatMap(template => {
      const value = expandWindows(template, environment);
      return value && isDirectory(value) ? [value] : [];
    });
  return [
    ...POSIX_FALLBACK_DIRECTORIES.map(directory =>
      directory.startsWith('~/') ? join(home, directory.slice(2)) : directory,
    ),
    ...nvmDefaultBin(home),
  ].filter(isDirectory);
};
