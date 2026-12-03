import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { connect } from 'node:net';
import { win32 } from 'node:path';
import type { ShellKind, ShellOrigin } from '@nesvo/contracts';
import {
  runCaptureProcess,
  type ProcessRunner,
  type ShellCapture,
} from './capture';
import { assign, type Environment } from './compose';
import { findExecutable } from './executables';
import {
  captureArguments,
  captureMarkers,
  parseCaptureOutput,
  parseEnvList,
  shellKindOf,
} from './shell-syntax';

export const MACHINE_ENVIRONMENT_KEY =
  'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment';
export const USER_ENVIRONMENT_KEY = 'HKCU:\\Environment';
export const SSH_AGENT_PIPE = '\\\\.\\pipe\\openssh-ssh-agent';
const WINDOWS_CAPTURE_TIMEOUT_MS = 5000;

export type RegistryEntry = {
  name: string;
  value: string;
  kind: 'REG_SZ' | 'REG_EXPAND_SZ' | 'other';
};
export type RegistryLocations = { machine: string; user: string };

const find = (environment: Readonly<Environment>, name: string) => {
  const key = Object.keys(environment).find(
    candidate => candidate.toUpperCase() === name.toUpperCase(),
  );
  return key === undefined ? undefined : environment[key];
};

export const expandWindowsValue = (
  value: string,
  environment: Readonly<Environment>,
) =>
  value.replace(/%([^%]+)%/g, (match, name: string) => find(environment, name) ?? match);

const joinPaths = (...values: (string | undefined)[]) =>
  values
    .flatMap(value => (value ?? '').split(';'))
    .map(entry => entry.trim())
    .filter(Boolean)
    .join(';');

export const composeRegistryEnvironment = (
  machine: readonly RegistryEntry[],
  user: readonly RegistryEntry[],
  session: Readonly<Environment>,
): Environment => {
  const result: Environment = {};
  const scope: Environment = { ...session };
  const apply = (entries: readonly RegistryEntry[]) => {
    for (const entry of entries) {
      if (entry.kind === 'other') continue;
      const value =
        entry.kind === 'REG_EXPAND_SZ'
          ? expandWindowsValue(entry.value, scope)
          : entry.value;
      if (entry.name.toUpperCase() === 'PATH') continue;
      assign(result, { [entry.name]: value }, 'win32');
      assign(scope, { [entry.name]: value }, 'win32');
    }
  };
  apply(machine);
  apply(user);
  const pathOf = (entries: readonly RegistryEntry[]) => {
    const entry = entries.find(item => item.name.toUpperCase() === 'PATH');
    if (!entry) return undefined;
    return entry.kind === 'REG_EXPAND_SZ'
      ? expandWindowsValue(entry.value, scope)
      : entry.value;
  };
  const path = joinPaths(pathOf(machine), pathOf(user));
  if (path) result.Path = path;
  return result;
};

const registryScript = (locations: RegistryLocations, nonce: string) =>
  [
    "$ErrorActionPreference = 'Stop'",
    'try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch {}',
    'function Read-Key($path) {',
    '  $key = Get-Item -LiteralPath $path -ErrorAction SilentlyContinue',
    '  if ($null -eq $key) { return @() }',
    '  @($key.GetValueNames() | Where-Object { $_ } | ForEach-Object {',
    "    [pscustomobject]@{ name = $_; value = [string]$key.GetValue($_, '', 'DoNotExpandEnvironmentNames'); kind = [string]$key.GetValueKind($_) }",
    '  })',
    '}',
    `$result = [pscustomobject]@{ machine = @(Read-Key '${locations.machine.replaceAll("'", "''")}'); user = @(Read-Key '${locations.user.replaceAll("'", "''")}') }`,
    `[Console]::Out.Write('__NESVO_REG_${nonce}_START__' + ($result | ConvertTo-Json -Compress -Depth 4) + '__NESVO_REG_${nonce}_END__')`,
  ].join('\n');

const powershellExecutable = (environment: Readonly<Environment>) =>
  win32.join(
    find(environment, 'SystemRoot') ?? 'C:\\Windows',
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  );

const entriesOf = (value: unknown): RegistryEntry[] =>
  (Array.isArray(value) ? value : value ? [value] : []).flatMap(item => {
    if (!item || typeof item !== 'object') return [];
    const { name, value: text, kind } = item as Record<string, unknown>;
    if (typeof name !== 'string' || typeof text !== 'string') return [];
    return [
      {
        name,
        value: text,
        kind:
          kind === 'String' ? 'REG_SZ' : kind === 'ExpandString' ? 'REG_EXPAND_SZ' : 'other',
      },
    ];
  });

export const parseRegistryOutput = (output: string, nonce: string) => {
  const start = `__NESVO_REG_${nonce}_START__`;
  const end = `__NESVO_REG_${nonce}_END__`;
  const from = output.indexOf(start);
  const to = output.lastIndexOf(end);
  if (from < 0 || to < from) return null;
  try {
    const parsed = JSON.parse(output.slice(from + start.length, to)) as {
      machine?: unknown;
      user?: unknown;
    };
    return { machine: entriesOf(parsed.machine), user: entriesOf(parsed.user) };
  } catch {
    return null;
  }
};

export const readRegistryEnvironment = async (
  environment: Readonly<Environment>,
  locations: RegistryLocations,
  run: ProcessRunner = runCaptureProcess,
) => {
  const nonce = randomBytes(8).toString('hex');
  const result = await run(
    powershellExecutable(environment),
    [
      '-NoLogo',
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-Command',
      registryScript(locations, nonce),
    ],
    {
      env: { ...environment },
      cwd: find(environment, 'SystemRoot') ?? 'C:\\',
      timeoutMs: WINDOWS_CAPTURE_TIMEOUT_MS,
    },
  );
  return {
    result,
    entries:
      result.state === 'exited' ? parseRegistryOutput(result.stdout, nonce) : null,
  };
};

export const stripJsonComments = (text: string) => {
  let output = '';
  let inString = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index]!;
    const next = text[index + 1];
    if (inString) {
      output += character;
      if (character === '\\') {
        output += next ?? '';
        index++;
      } else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') {
      inString = true;
      output += character;
    } else if (character === '/' && next === '/') {
      while (index < text.length && text[index] !== '\n') index++;
      output += '\n';
    } else if (character === '/' && next === '*') {
      index += 2;
      while (index < text.length && !(text[index] === '*' && text[index + 1] === '/'))
        index++;
      index++;
    } else output += character;
  }
  return output.replace(/,(\s*[}\]])/g, '$1');
};

const parseJsonc = (text: string): unknown => {
  try {
    return JSON.parse(stripJsonComments(text.replace(/^\uFEFF/, '')));
  } catch {
    return null;
  }
};

export const commandlineProgram = (
  commandline: string,
  environment: Readonly<Environment>,
) => {
  const expanded = expandWindowsValue(commandline.trim(), environment);
  const quoted = /^"([^"]+)"/.exec(expanded);
  const first = quoted ? quoted[1]! : expanded.split(/\s+/)[0]!;
  if (!first) return null;
  if (win32.isAbsolute(first)) return first;
  return findExecutable(first, find(environment, 'PATH') ?? '', 'win32', find(environment, 'PATHEXT'));
};

const dynamicProfiles: Record<string, string> = {
  'Windows.Terminal.PowershellCore': 'pwsh.exe',
  'Git': 'bash.exe',
};

export const windowsTerminalShell = (
  settingsText: string,
  environment: Readonly<Environment>,
) => {
  const settings = parseJsonc(settingsText) as {
    defaultProfile?: unknown;
    profiles?: { list?: unknown } | unknown[];
  } | null;
  if (!settings || typeof settings !== 'object') return null;
  const listed = Array.isArray(settings.profiles)
    ? settings.profiles
    : settings.profiles && typeof settings.profiles === 'object'
      ? settings.profiles.list
      : null;
  const list = (Array.isArray(listed) ? listed : []).filter(
    (item): item is Record<string, unknown> =>
      !!item && typeof item === 'object' && !Array.isArray(item),
  );
  if (typeof settings.defaultProfile !== 'string') return null;
  const wanted = settings.defaultProfile.toLowerCase();
  const profile =
    list.find(item => String(item.guid ?? '').toLowerCase() === wanted) ??
    list.find(item => String(item.name ?? '').toLowerCase() === wanted);
  if (!profile) return null;
  if (typeof profile.commandline === 'string')
    return commandlineProgram(profile.commandline, environment);
  const source = typeof profile.source === 'string' ? profile.source : '';
  if (source.includes('Wsl') || source.includes('Azure')) return null;
  if (source === 'Git' || /git bash/i.test(String(profile.name ?? '')))
    return findGitBash(environment);
  const program =
    dynamicProfiles[source] ??
    (/powershell/i.test(String(profile.name ?? '')) ? 'powershell.exe' : null) ??
    (/command prompt/i.test(String(profile.name ?? '')) ? 'cmd.exe' : null);
  return program ? commandlineProgram(program, environment) : null;
};

export const vscodeShell = (
  settingsText: string,
  environment: Readonly<Environment>,
) => {
  const settings = parseJsonc(settingsText) as Record<string, unknown> | null;
  const name = settings?.['terminal.integrated.defaultProfile.windows'];
  if (typeof name !== 'string') return null;
  const profiles = settings?.['terminal.integrated.profiles.windows'] as
    | Record<string, { path?: string | string[] }>
    | undefined;
  const configured = profiles?.[name]?.path;
  const path = Array.isArray(configured) ? configured[0] : configured;
  if (path) return commandlineProgram(`"${path}"`, environment);
  if (name === 'Git Bash') return findGitBash(environment);
  if (name === 'Command Prompt') return commandlineProgram('cmd.exe', environment);
  if (name === 'PowerShell')
    return (
      commandlineProgram('pwsh.exe', environment) ??
      commandlineProgram('powershell.exe', environment)
    );
  if (name === 'Windows PowerShell')
    return commandlineProgram('powershell.exe', environment);
  return null;
};

const readText = (path: string) => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
};

export const windowsTerminalSettingsFiles = (
  environment: Readonly<Environment>,
) => {
  const local = find(environment, 'LOCALAPPDATA');
  if (!local) return [];
  const packages = win32.join(local, 'Packages');
  let names: string[] = [];
  try {
    names = readdirSync(packages).filter(name =>
      /^Microsoft\.WindowsTerminal(Preview)?_/.test(name),
    );
  } catch {
    names = [];
  }
  return [
    ...names.map(name => win32.join(packages, name, 'LocalState', 'settings.json')),
    win32.join(local, 'Microsoft', 'Windows Terminal', 'settings.json'),
  ];
};

export const detectWindowsShell = (
  configured: { shell: string; origin: ShellOrigin } | null,
  environment: Readonly<Environment>,
  read: (path: string) => string | null = readText,
): { shell: string; origin: ShellOrigin } | null => {
  if (configured) return configured;
  for (const file of windowsTerminalSettingsFiles(environment)) {
    const text = read(file);
    const shell = text ? windowsTerminalShell(text, environment) : null;
    if (shell) return { shell, origin: 'windows-terminal' };
  }
  const roaming = find(environment, 'APPDATA');
  if (roaming) {
    const text = read(win32.join(roaming, 'Code', 'User', 'settings.json'));
    const shell = text ? vscodeShell(text, environment) : null;
    if (shell) return { shell, origin: 'vscode' };
  }
  return null;
};

export const findGitBash = (environment: Readonly<Environment>) => {
  const path = find(environment, 'PATH') ?? '';
  const git = findExecutable('git', path, 'win32', find(environment, 'PATHEXT'));
  const roots = [
    ...(git ? [win32.dirname(win32.dirname(git))] : []),
    ...['ProgramFiles', 'ProgramW6432', 'ProgramFiles(x86)'].flatMap(name => {
      const base = find(environment, name);
      return base ? [win32.join(base, 'Git')] : [];
    }),
    ...(find(environment, 'LOCALAPPDATA')
      ? [win32.join(find(environment, 'LOCALAPPDATA')!, 'Programs', 'Git')]
      : []),
  ];
  for (const root of roots) {
    const candidate = win32.join(root, 'bin', 'bash.exe');
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      continue;
    }
  }
  return null;
};

export const msysRoot = (bash: string) => {
  const directory = win32.dirname(bash);
  const parent = win32.dirname(directory);
  return win32.basename(parent).toLowerCase() === 'usr'
    ? win32.dirname(parent)
    : parent;
};

export const translateMsysPath = (value: string, root: string) =>
  value
    .split(':')
    .filter(Boolean)
    .map(entry => {
      const drive = /^\/([a-zA-Z])(\/.*)?$/.exec(entry);
      if (drive)
        return `${drive[1]!.toUpperCase()}:${(drive[2] ?? '\\').replaceAll('/', '\\')}`;
      if (entry.startsWith('/')) return win32.join(root, entry.replaceAll('/', '\\'));
      return entry;
    })
    .join(';');

const MSYS_ONLY = [
  'HOME',
  'TMP',
  'TEMP',
  'TMPDIR',
  'SHELL',
  'TERM',
  'MSYSTEM',
  'MSYSTEM_CARCH',
  'MSYSTEM_CHOST',
  'MSYSTEM_PREFIX',
  'MINGW_CHOST',
  'MINGW_PACKAGE_PREFIX',
  'MINGW_PREFIX',
  'ORIGINAL_PATH',
  'ORIGINAL_TEMP',
  'ORIGINAL_TMP',
  'EXEPATH',
  'PLINK_PROTOCOL',
  'MANPATH',
  'INFOPATH',
  'PKG_CONFIG_PATH',
  'ACLOCAL_PATH',
  'CONFIG_SITE',
  'SHLVL',
  'PS1',
];

export const windowsShellKind = (shell: string): ShellKind => {
  const kind = shellKindOf(shell);
  return kind === 'bash' || kind === 'sh' ? 'git-bash' : kind;
};

export const captureWindowsShell = async (
  candidate: { shell: string; origin: ShellOrigin },
  start: Readonly<Environment>,
  loadProfile: boolean,
  run: ProcessRunner = runCaptureProcess,
): Promise<{ capture: ShellCapture | null; detail: string | null; state: 'resolved' | 'failed' | 'timed-out'; durationMs: number }> => {
  const kind = windowsShellKind(candidate.shell);
  const nonce = randomBytes(8).toString('hex');
  const markers = captureMarkers(nonce);
  const cwd = find(start, 'USERPROFILE') ?? find(start, 'SystemRoot') ?? 'C:\\';
  const env = { ...start, TERM: 'dumb' };
  let args: string[];
  let decode = (stdout: string) =>
    parseCaptureOutput(kind === 'powershell' ? 'powershell' : kind === 'nushell' ? 'nushell' : 'bash', stdout, markers, ';');
  if (kind === 'powershell')
    args = [
      '-NoLogo',
      ...(loadProfile ? [] : ['-NoProfile']),
      '-NonInteractive',
      '-Command',
      `try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch {}; [Console]::Out.Write('${markers.start}' + (Get-ChildItem Env: | Select-Object Name,Value | ConvertTo-Json -Compress) + '${markers.end}')`,
    ];
  else if (kind === 'cmd') {
    args = ['/u', ...(loadProfile ? [] : ['/d']), '/c', `echo ${markers.start}&set&echo ${markers.end}`];
    decode = stdout => {
      const from = stdout.indexOf(markers.start);
      const to = stdout.lastIndexOf(markers.end);
      if (from < 0 || to < from) return null;
      return {
        variables: parseEnvList(
          stdout.slice(from + markers.start.length, to).replace(/\r/g, '').trim(),
        ),
        openFiles: null,
        umask: null,
      };
    };
  } else if (kind === 'nushell')
    args = captureArguments('nushell', markers, { loadProfile });
  else args = captureArguments('bash', markers, { loadProfile });
  const result = await run(candidate.shell, args, {
    env,
    cwd,
    timeoutMs: WINDOWS_CAPTURE_TIMEOUT_MS,
    ...(kind === 'cmd' ? { encoding: 'utf16le' as const } : {}),
  });
  const parsed = result.state === 'exited' ? decode(result.stdout) : null;
  if (parsed && kind === 'git-bash') {
    const root = msysRoot(candidate.shell);
    const path = parsed.variables.PATH;
    for (const name of MSYS_ONLY) delete parsed.variables[name];
    delete parsed.variables.PATH;
    if (path) parsed.variables.Path = translateMsysPath(path, root);
  }
  if (parsed) delete parsed.variables.TERM;
  const ok = !!parsed && Object.keys(parsed.variables).length > 0;
  return {
    capture: ok
      ? {
          shell: candidate.shell,
          kind,
          origin: candidate.origin,
          parsed: parsed!,
          durationMs: result.durationMs,
        }
      : null,
    state: result.state === 'timed-out' ? 'timed-out' : ok ? 'resolved' : 'failed',
    detail:
      result.state === 'timed-out'
        ? `The shell did not answer within ${WINDOWS_CAPTURE_TIMEOUT_MS / 1000} seconds.`
        : ok
          ? null
          : 'The shell did not report its environment.',
    durationMs: result.durationMs,
  };
};

export const sshAgentPipeAnswers = (pipe = SSH_AGENT_PIPE) =>
  new Promise<boolean>(resolve => {
    if (!existsSync(pipe)) return resolve(false);
    const socket = connect(pipe);
    const finish = (value: boolean) => {
      clearTimeout(timer);
      socket.destroy();
      resolve(value);
    };
    const timer = setTimeout(() => finish(false), 1000);
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
