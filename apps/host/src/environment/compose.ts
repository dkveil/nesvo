import { posix, win32 } from 'node:path';
import type { ToolPathSource } from '@nesvo/contracts';

export type Environment = Record<string, string>;
export type PathLayer = { source: ToolPathSource; directories: readonly string[] };
export type PathEntry = { directory: string; sources: ToolPathSource[] };

export const TERMINAL_VARIABLES = [
  'TERM_PROGRAM',
  'TERM_PROGRAM_VERSION',
  'TERM_SESSION_ID',
  'ITERM_*',
  'WT_SESSION',
  'WT_PROFILE_ID',
  'TTY',
  'COLUMNS',
  'LINES',
  'SHLVL',
  '_',
  'OLDPWD',
  'PWD',
] as const;

export const SECRET_NAME = /(^|_)(KEY|TOKEN|SECRET|PASSWORD)$/i;

const TEST_PASSTHROUGH = /^NESVO_(?:FIXTURE_|CODEX_FIXTURE_|TEST_)/;

export const pathKeyOf = (environment: Readonly<Environment>) =>
  Object.keys(environment).find(key => key.toUpperCase() === 'PATH') ?? 'PATH';

export const pathDelimiter = (platform: NodeJS.Platform) =>
  platform === 'win32' ? ';' : ':';

export const matchesPattern = (
  name: string,
  pattern: string,
  platform: NodeJS.Platform,
) => {
  const [left, right] =
    platform === 'win32'
      ? [name.toUpperCase(), pattern.toUpperCase()]
      : [name, pattern];
  return right.endsWith('*') ? left.startsWith(right.slice(0, -1)) : left === right;
};

export const removeMatching = (
  environment: Environment,
  patterns: readonly string[],
  platform: NodeJS.Platform,
) => {
  const removed: string[] = [];
  for (const name of Object.keys(environment))
    if (patterns.some(pattern => matchesPattern(name, pattern, platform))) {
      delete environment[name];
      removed.push(name);
    }
  return removed;
};

export const assign = (
  environment: Environment,
  values: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
) => {
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) continue;
    if (platform === 'win32')
      for (const key of Object.keys(environment))
        if (key !== name && key.toUpperCase() === name.toUpperCase())
          delete environment[key];
    environment[name] = value;
  }
  return environment;
};

export const definedEnvironment = (
  source: Readonly<Record<string, string | undefined>>,
): Environment =>
  Object.fromEntries(
    Object.entries(source).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );

const pathModule = (platform: NodeJS.Platform) =>
  platform === 'win32' ? win32 : posix;

const expandHome = (
  directory: string,
  home: string,
  platform: NodeJS.Platform,
) =>
  directory === '~'
    ? home
    : directory.startsWith('~/') || directory.startsWith('~' + String.fromCharCode(92))
      ? pathModule(platform).join(home, directory.slice(2))
      : directory;

export const mergePath = (
  layers: readonly PathLayer[],
  platform: NodeJS.Platform,
  home: string,
) => {
  const entries = new Map<string, PathEntry>();
  const ignored: { directory: string; source: ToolPathSource; reason: string }[] =
    [];
  for (const { source, directories } of layers)
    for (const raw of directories) {
      const trimmed = raw.trim().replace(/^"(.*)"$/, '$1');
      if (!trimmed) continue;
      const expanded =
        source === 'setting' || source === 'profile' || source === 'fallback'
          ? expandHome(trimmed, home, platform)
          : trimmed;
      if (!pathModule(platform).isAbsolute(expanded)) {
        if (ignored.length < 64)
          ignored.push({
            directory: raw.slice(0, 4096),
            source,
            reason: 'Relative directories are ignored.',
          });
        continue;
      }
      const normalized = pathModule(platform).normalize(expanded);
      const directory =
        normalized === pathModule(platform).parse(normalized).root
          ? normalized
          : normalized.replace(/(?<=.)[\\/]+$/, '');
      const key = platform === 'win32' ? directory.toLowerCase() : directory;
      const existing = entries.get(key);
      if (existing) {
        if (!existing.sources.includes(source)) existing.sources.push(source);
      } else entries.set(key, { directory, sources: [source] });
    }
  return { entries: [...entries.values()], ignored };
};

export const withoutStaleMultishell = (
  directories: readonly string[],
  stale: string | undefined,
  current: string | undefined,
) =>
  stale && stale !== current
    ? directories.filter(
        entry => entry !== stale && !entry.startsWith(stale + '/'),
      )
    : [...directories];

export type ComposeInput = {
  platform: NodeJS.Platform;
  inherited: Readonly<Environment>;
  captured: Readonly<Environment> | null;
  injected: Readonly<Environment>;
  pathLayers: {
    setting: readonly string[];
    profile: readonly string[];
    fallback: readonly string[];
  };
  previousMultishell?: string;
  removals: readonly string[];
  additions: Readonly<Environment>;
  home: string;
};

export const composeEnvironment = (input: ComposeInput) => {
  const { platform } = input;
  const delimiter = pathDelimiter(platform);
  const environment: Environment = { ...input.inherited };
  const removed = new Set<string>();
  const captured = { ...(input.captured ?? {}) };
  for (const [name, value] of Object.entries(input.injected))
    if (captured[name] === value && input.inherited[name] !== value)
      delete captured[name];
  for (const name of Object.keys(captured))
    if (/^NESVO_/i.test(name)) {
      delete captured[name];
      removed.add(name);
    }
  const capturedPath = captured[pathKeyOf(captured)];
  delete captured[pathKeyOf(captured)];
  assign(environment, captured, platform);
  if (!environment.HOME && platform !== 'win32') environment.HOME = input.home;
  const inheritedPath = Object.entries(input.inherited)
    .filter(([key]) => key.toUpperCase() === 'PATH')
    .map(([, value]) => value)
    .join(delimiter);
  const multishell = captured.FNM_MULTISHELL_PATH;
  const { entries, ignored } = mergePath(
    [
      { source: 'setting', directories: input.pathLayers.setting },
      { source: 'profile', directories: input.pathLayers.profile },
      {
        source: 'login-shell',
        directories: withoutStaleMultishell(
          (capturedPath ?? '').split(delimiter),
          input.previousMultishell,
          multishell,
        ),
      },
      {
        source: 'inherited',
        directories: withoutStaleMultishell(
          inheritedPath.split(delimiter),
          input.previousMultishell,
          multishell,
        ),
      },
      { source: 'fallback', directories: input.pathLayers.fallback },
    ],
    platform,
    input.home,
  );
  for (const name of removeMatching(
    environment,
    TERMINAL_VARIABLES,
    platform,
  ))
    removed.add(name);
  for (const name of removeMatching(environment, input.removals, platform))
    removed.add(name);
  assign(environment, input.additions, platform);
  for (const key of Object.keys(environment))
    if (key.toUpperCase() === 'PATH') delete environment[key];
  environment[platform === 'win32' ? 'Path' : 'PATH'] = entries
    .map(entry => entry.directory)
    .join(delimiter);
  return { environment, entries, ignored, removed: [...removed].sort() };
};

export type ChildOptions = {
  restricted?: { needs: readonly string[] } | false;
  set?: Readonly<Record<string, string | undefined>>;
  keepNesvo?: readonly string[];
};

export const childEnvironment = (
  host: Readonly<Environment>,
  platform: NodeJS.Platform,
  options: ChildOptions = {},
) => {
  const environment: Environment = {};
  const withheld: string[] = [];
  for (const [name, value] of Object.entries(host)) {
    if (name === 'ELECTRON_RUN_AS_NODE') continue;
    if (
      /^NESVO_/i.test(name) &&
      !options.keepNesvo?.includes(name) &&
      !TEST_PASSTHROUGH.test(name)
    )
      continue;
    if (
      options.restricted &&
      SECRET_NAME.test(name) &&
      !options.restricted.needs.includes(name)
    ) {
      withheld.push(name);
      continue;
    }
    environment[name] = value;
  }
  assign(environment, options.set ?? {}, platform);
  return { environment, withheld: withheld.sort() };
};
