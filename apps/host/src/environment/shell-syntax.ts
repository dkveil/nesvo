import { basename } from 'node:path';
import type { ShellKind } from '@nesvo/contracts';

export type CaptureMarkers = { start: string; end: string; limits: string };

export type ParsedCapture = {
  variables: Record<string, string>;
  openFiles: number | null;
  umask: string | null;
};

const DEBUG_TRAP_KINDS = new Set<ShellKind>(['zsh', 'bash', 'sh']);

export const shellKindOf = (shell: string): ShellKind => {
  const name = basename(shell.replaceAll('\\', '/'))
    .toLowerCase()
    .replace(/\.exe$/, '');
  if (name === 'zsh') return 'zsh';
  if (name === 'bash') return 'bash';
  if (name === 'fish') return 'fish';
  if (name === 'nu' || name === 'nushell') return 'nushell';
  if (name === 'pwsh' || name === 'powershell') return 'powershell';
  if (name === 'cmd') return 'cmd';
  if (['sh', 'dash', 'ash', 'ksh', 'ksh93', 'mksh'].includes(name)) return 'sh';
  return 'other';
};

export const captureMarkers = (nonce: string): CaptureMarkers => ({
  start: `__NESVO_ENV_${nonce}_START__`,
  end: `__NESVO_ENV_${nonce}_END__`,
  limits: `__NESVO_ENV_${nonce}_LIMITS__`,
});

const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`;

export const DIRECTORY_HOOKS = {
  posix: [
    'command -v direnv >/dev/null 2>&1 && eval "$(direnv export SHELL_NAME 2>/dev/null)"',
    'command -v mise >/dev/null 2>&1 && eval "$(mise hook-env -s SHELL_NAME 2>/dev/null)"',
    '[ -f .nvmrc ] && command -v nvm >/dev/null 2>&1 && nvm use >/dev/null 2>&1',
  ],
  fish: [
    'type -q direnv; and direnv export fish 2>/dev/null | source',
    'type -q mise; and mise hook-env -s fish 2>/dev/null | source',
  ],
} as const;

const changeDirectory = (kind: ShellKind, folder: string | undefined) => {
  if (!folder) return '';
  if (kind === 'fish')
    return `cd ${quote(folder)} 2>/dev/null; ${DIRECTORY_HOOKS.fish.join('; ')}; `;
  if (kind === 'nushell') return `cd ${JSON.stringify(folder)}; `;
  const name = kind === 'zsh' ? 'zsh' : 'bash';
  return `cd -- ${quote(folder)} 2>/dev/null; ${DIRECTORY_HOOKS.posix
    .map(hook => hook.replaceAll('SHELL_NAME', name) + ' || true')
    .join('; ')}; `;
};

export const captureArguments = (
  kind: ShellKind,
  markers: CaptureMarkers,
  options: { loadProfile: boolean; folder?: string },
): string[] => {
  const cd = changeDirectory(kind, options.folder);
  if (kind === 'nushell')
    return [
      ...(options.loadProfile ? ['-l'] : []),
      '-c',
      `${cd}print -n ${JSON.stringify(markers.start)}; print -n ($env | to json -r); print -n ${JSON.stringify(markers.end)}`,
    ];
  if (kind === 'fish')
    return [
      ...(options.loadProfile ? ['-l', '-i'] : ['-l']),
      '-c',
      `${cd}printf '%s' ${quote(markers.start)}; command env -0; printf '%s' ${quote(markers.end)}; printf '%s%s %s' ${quote(markers.limits)} (ulimit -n) (umask)`,
    ];
  const trap = DEBUG_TRAP_KINDS.has(kind)
    ? '(trap - DEBUG) 2>/dev/null && trap - DEBUG; '
    : '';
  return [
    ...(options.loadProfile ? ['-i', '-l'] : ['-l']),
    '-c',
    `${trap}${cd}printf '%s' ${quote(markers.start)}; command env -0 2>/dev/null || command env; printf '%s' ${quote(markers.end)}; printf '%s%s %s' ${quote(markers.limits)} "$(ulimit -n 2>/dev/null)" "$(umask 2>/dev/null)"`,
  ];
};

const between = (output: string, markers: CaptureMarkers) => {
  const start = output.indexOf(markers.start);
  if (start < 0) return null;
  const from = start + markers.start.length;
  const end = output.lastIndexOf(markers.end);
  if (end < from) return null;
  return { body: output.slice(from, end), rest: output.slice(end) };
};

const nameIsValid = (name: string) => /^[^=\0]+$/.test(name);

export const parseEnvList = (body: string): Record<string, string> => {
  const separator = body.includes('\0') ? '\0' : '\n';
  const variables: Record<string, string> = {};
  for (const entry of body.split(separator)) {
    const index = entry.indexOf('=');
    if (index <= 0) continue;
    const name = entry.slice(0, index);
    if (nameIsValid(name)) variables[name] = entry.slice(index + 1);
  }
  return variables;
};

const stringValue = (value: unknown, delimiter: string): string | null => {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  if (Array.isArray(value) && value.every(item => typeof item === 'string'))
    return value.join(delimiter);
  return null;
};

export const parseJsonEnvironment = (
  body: string,
  delimiter: string,
): Record<string, string> | null => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body.trim());
  } catch {
    return null;
  }
  const variables: Record<string, string> = {};
  const entries = Array.isArray(parsed)
    ? parsed.flatMap(item =>
        item && typeof item === 'object' && 'Name' in item && 'Value' in item
          ? [[String(item.Name), item.Value] as const]
          : [],
      )
    : parsed && typeof parsed === 'object'
      ? Object.entries(parsed)
      : null;
  if (!entries) return null;
  for (const [name, value] of entries) {
    const text = stringValue(value, delimiter);
    if (text !== null && nameIsValid(name)) variables[name] = text;
  }
  return variables;
};

const parseLimits = (rest: string, markers: CaptureMarkers) => {
  const index = rest.indexOf(markers.limits);
  if (index < 0) return { openFiles: null, umask: null };
  const [files, mask] = rest
    .slice(index + markers.limits.length)
    .trim()
    .split(/\s+/);
  const openFiles = files && /^\d+$/.test(files) ? Number(files) : null;
  return {
    openFiles,
    umask: mask && /^0?[0-7]{3,4}$/.test(mask) ? mask : null,
  };
};

export const parseCaptureOutput = (
  kind: ShellKind,
  output: string,
  markers: CaptureMarkers,
  delimiter = ':',
): ParsedCapture | null => {
  const section = between(output, markers);
  if (!section) return null;
  const variables =
    kind === 'nushell' || kind === 'powershell'
      ? parseJsonEnvironment(section.body, delimiter)
      : parseEnvList(section.body);
  if (!variables) return null;
  return { variables, ...parseLimits(section.rest, markers) };
};
