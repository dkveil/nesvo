import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { isAbsolute, join, normalize } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  toolPathDirectoriesSchema,
  type ConfigurationValue,
  type ToolPathDiagnostics,
  type ToolPathSource,
} from '@nesvo/contracts';
import { z } from 'zod';
import {
  installSetupNativeBindings,
  SetupNativeBindings,
} from '../setup-native-bindings';
import type { LoadedSetupProfile } from '../setup-profile-file';
import type { SetupReviewInspection } from '../setup-profile-review-queue';
import { activeSetupProfile } from '../setup-profile-service';
import {
  ConfigurationRefusal,
  revisionedSlot,
} from '../workflows/configuration-changes';
import { OwnedProcessError, runOwnedProcess } from './owned-process';

type LoginShell = ToolPathDiagnostics['loginShell'] & {
  directories: string[];
};
type Layer = { source: ToolPathSource; directories: readonly string[] };
type Ignored = ToolPathDiagnostics['ignored'][number];

export const TOOL_PATH_DECLARATION = 'toolPath.directories';
const SETTING_KEY = 'tool-path';
const LOGIN_SHELL_TIMEOUT_MS = 5000;
const MAX_LOGIN_SHELL_OUTPUT_BYTES = 256 * 1024;
const PATH_MARKER = '__NESVO_TOOL_PATH__';
const FALLBACK_DIRECTORIES = [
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
  '~/.cargo/bin',
  '~/.bun/bin',
  '~/.deno/bin',
  '~/go/bin',
  '/usr/bin',
  '/bin',
  '/usr/sbin',
  '/sbin',
];

const storedSetting = z
  .strictObject({
    directories: toolPathDirectoriesSchema,
    revision: z.number().int().nonnegative(),
  })
  .catch({ directories: [], revision: 0 });

const digest = (input: unknown) =>
  createHash('sha256').update(JSON.stringify(input)).digest('hex');

const expandHome = (directory: string) =>
  directory === '~'
    ? homedir()
    : /^~[\\/]/.test(directory)
      ? join(homedir(), directory.slice(2))
      : directory;

const isDirectory = (directory: string) => {
  try {
    return statSync(directory, { throwIfNoEntry: false })?.isDirectory() ?? false;
  } catch {
    return false;
  }
};

const userShell = () => {
  try {
    return userInfo().shell ?? '';
  } catch {
    return '';
  }
};

export async function readLoginShellPath(
  environment: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform,
  signal?: AbortSignal,
): Promise<LoginShell> {
  const result = (
    state: LoginShell['state'],
    shell: string | null,
    detail: string | null = null,
    durationMs: number | null = null,
    directories: string[] = [],
  ): LoginShell => ({ state, shell, detail, durationMs, directories });
  if (platform === 'win32') return result('unsupported', null);
  const configured = environment.NESVO_LOGIN_SHELL?.trim();
  if (configured === 'off') return result('disabled', null);
  const shell = configured || environment.SHELL?.trim() || userShell();
  if (!shell || !isAbsolute(shell))
    return result(
      'failed',
      shell || null,
      'No absolute login shell is configured.',
    );
  const started = performance.now();
  try {
    const output = await runOwnedProcess({
      command: shell,
      args: [
        '-l',
        '-i',
        '-c',
        `printf '%s%s%s' '${PATH_MARKER}' "$PATH" '${PATH_MARKER}'`,
      ],
      cwd: isDirectory(homedir()) ? homedir() : '/',
      env: { ...environment, TERM: 'dumb' },
      timeoutMs: LOGIN_SHELL_TIMEOUT_MS,
      maxOutputBytes: MAX_LOGIN_SHELL_OUTPUT_BYTES,
      signal,
    });
    const duration = Math.round(output.durationMs);
    if (output.timedOut)
      return result(
        'timed-out',
        shell,
        `The login shell did not answer within ${LOGIN_SHELL_TIMEOUT_MS / 1000} seconds.`,
        duration,
      );
    const reported = new RegExp(`${PATH_MARKER}([^\\n]*?)${PATH_MARKER}`).exec(
      output.stdout,
    )?.[1];
    if (reported === undefined)
      return result(
        'failed',
        shell,
        output.code === 0
          ? 'The login shell did not report PATH.'
          : `The login shell exited with code ${output.code ?? 'unknown'}.`,
        duration,
      );
    return result(
      'resolved',
      shell,
      null,
      duration,
      reported.split(':'),
    );
  } catch (error) {
    return result(
      'failed',
      shell,
      error instanceof OwnedProcessError
        ? 'The login shell could not be started.'
        : 'The login shell could not be read.',
      Math.round(performance.now() - started),
    );
  }
}

export function mergeToolPath(
  layers: readonly Layer[],
  platform: NodeJS.Platform = process.platform,
) {
  const entries = new Map<
    string,
    { directory: string; sources: ToolPathSource[] }
  >();
  const ignored: Ignored[] = [];
  for (const { source, directories } of layers)
    for (const raw of directories) {
      if (!raw) continue;
      const expanded =
        source === 'setting' || source === 'profile' || source === 'fallback'
          ? expandHome(raw)
          : raw;
      if (!isAbsolute(expanded)) {
        if (ignored.length < 64)
          ignored.push({
            directory: raw.slice(0, 4096),
            source,
            reason: 'Relative directories are ignored.',
          });
        continue;
      }
      const directory = normalize(expanded).replace(/(?<=.)[\\/]+$/, '');
      const key = platform === 'win32' ? directory.toLowerCase() : directory;
      const existing = entries.get(key);
      if (existing) {
        if (!existing.sources.includes(source)) existing.sources.push(source);
      } else entries.set(key, { directory, sources: [source] });
    }
  return { entries: [...entries.values()], ignored };
}

export class ToolPath {
  readonly profile: SetupNativeBindings;
  private readonly database: DatabaseSync;
  private readonly environment: NodeJS.ProcessEnv;
  private readonly platform: NodeJS.Platform;
  private readonly inherited: string;
  private login: LoginShell;
  private current: ToolPathDiagnostics | null = null;
  private ready: Promise<void> = Promise.resolve();
  private closed = false;
  private readonly stopping = new AbortController();

  constructor(
    database: DatabaseSync,
    environment: NodeJS.ProcessEnv = process.env,
    platform: NodeJS.Platform = process.platform,
  ) {
    this.database = database;
    this.environment = environment;
    this.platform = platform;
    this.inherited = environment.PATH ?? '';
    this.login = {
      state: platform === 'win32' ? 'unsupported' : 'disabled',
      shell: null,
      detail: null,
      durationMs: null,
      directories: [],
    };
    installSetupNativeBindings(database);
    this.profile = new SetupNativeBindings(database, 'tool-path');
  }

  initialize() {
    if (this.platform !== 'win32' && this.environment.NESVO_LOGIN_SHELL !== 'off')
      this.login = { ...this.login, state: 'pending' };
    this.refresh();
    this.ready = readLoginShellPath(
      { ...this.environment, PATH: this.inherited },
      this.platform,
      this.stopping.signal,
    ).then(login => {
      if (this.closed) return;
      this.login = login;
      this.refresh();
    });
  }

  close() {
    this.closed = true;
    this.stopping.abort();
  }

  whenReady() {
    return this.ready;
  }

  private delimiter() {
    return this.platform === 'win32' ? ';' : ':';
  }

  private read() {
    const row = this.database
      .prepare('SELECT value FROM metadata WHERE key = ?')
      .get(SETTING_KEY);
    try {
      return storedSetting.parse(JSON.parse(String(row?.value ?? 'null')));
    } catch {
      return storedSetting.parse(null);
    }
  }

  private profileDirectories(): string[] {
    try {
      const profile = activeSetupProfile(this.database);
      const declared = profile?.toolPath;
      if (!profile || !declared) return [];
      const id = digest([profile.path, TOOL_PATH_DECLARATION]);
      const binding = this.profile.get(id);
      return binding &&
        !binding.revoked &&
        binding.fingerprint === this.fingerprint(declared.directories, id) &&
        this.profile.passes(id)
        ? declared.directories
        : [];
    } catch {
      return [];
    }
  }

  private fingerprint(directories: readonly string[], id: string) {
    return digest([directories, this.profile.get(id)?.generation ?? 0]);
  }

  refresh() {
    const delimiter = this.delimiter();
    const { entries, ignored } = mergeToolPath(
      [
        { source: 'setting', directories: this.read().directories },
        { source: 'profile', directories: this.profileDirectories() },
        { source: 'login-shell', directories: this.login.directories },
        { source: 'inherited', directories: this.inherited.split(delimiter) },
        {
          source: 'fallback',
          directories:
            this.platform === 'win32'
              ? []
              : FALLBACK_DIRECTORIES.filter(directory =>
                  isDirectory(expandHome(directory)),
                ),
        },
      ],
      this.platform,
    );
    const path = entries.map(entry => entry.directory).join(delimiter);
    this.environment.PATH = path;
    const { state, shell, detail, durationMs } = this.login;
    const loginShell = { state, shell, detail, durationMs };
    this.current = {
      delimiter,
      path,
      entries: entries.map(entry => ({
        ...entry,
        exists: isDirectory(entry.directory),
      })),
      ignored,
      loginShell,
      resolvedAt: new Date().toISOString(),
    };
    return this.current;
  }

  diagnostics(): ToolPathDiagnostics {
    return this.current ?? this.refresh();
  }

  private validate = (value: ConfigurationValue) => {
    if (value.kind !== 'tool-path')
      throw new ConfigurationRefusal(
        'invalid-request',
        'Enter the additional PATH directories.',
      );
    for (const directory of value.value) {
      const expanded = expandHome(directory);
      if (!isAbsolute(expanded))
        throw new ConfigurationRefusal(
          'invalid-request',
          `Enter an absolute directory or one that starts with ~/: ${directory}`,
        );
      if (expanded.includes(this.delimiter()))
        throw new ConfigurationRefusal(
          'invalid-request',
          `A directory cannot contain "${this.delimiter()}": ${directory}`,
        );
    }
    return value;
  };

  configuration() {
    return revisionedSlot(
      SETTING_KEY,
      () => {
        const { directories, revision } = this.read();
        return { value: { kind: 'tool-path', value: directories }, revision };
      },
      value => {
        const directories = this.validate(value).value as string[];
        this.database
          .prepare(
            'INSERT INTO metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          )
          .run(
            SETTING_KEY,
            JSON.stringify({
              directories,
              revision: this.read().revision + 1,
            }),
          );
        this.refresh();
      },
      (before, after) => {
        const previous =
          before?.kind === 'tool-path' ? new Set(before.value) : new Set();
        return after.kind === 'tool-path' &&
          after.value.some(directory => !previous.has(directory))
          ? 'authority'
          : 'review';
      },
      this.validate,
    );
  }

  reconcile(profile: LoadedSetupProfile | null) {
    this.profile.reconcile(profile);
    this.refresh();
  }

  inspectProfile: SetupReviewInspection = async (profile, entry) => {
    if (entry.key !== TOOL_PATH_DECLARATION || !profile.toolPath)
      return undefined;
    const { directories } = profile.toolPath;
    const invalid = directories.find(
      directory =>
        !isAbsolute(expandHome(directory)) ||
        expandHome(directory).includes(this.delimiter()),
    );
    if (invalid)
      return `Use absolute directories or ones that start with ~/ on this computer: ${invalid}`;
    const id = digest([profile.path, TOOL_PATH_DECLARATION]);
    const fingerprint = this.fingerprint(directories, id);
    return {
      fingerprint,
      description: [
        'Additional PATH directories for sessions and automations on this computer:',
        ...directories.map(directory => '• ' + directory),
      ].join('\n'),
      accept: () => {
        this.profile.bind(
          id,
          profile,
          entry.key,
          entry.revision,
          fingerprint,
          this.profile.get(id)?.generation ?? 0,
        );
        this.refresh();
      },
      applied: () => {
        const binding = this.profile.get(id);
        return (
          !!binding &&
          !binding.revoked &&
          binding.fingerprint === fingerprint &&
          this.profile.passes(id)
        );
      },
      revoke: () => {
        this.profile.revoke(id);
        this.refresh();
      },
    };
  };
}
