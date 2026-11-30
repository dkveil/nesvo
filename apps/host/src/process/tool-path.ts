import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  toolPathDirectoriesSchema,
  type ConfigurationValue,
  type ToolPathDiagnostics,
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
import { terminalEnvironment } from '../environment/source';

export const TOOL_PATH_DECLARATION = 'toolPath.directories';
const SETTING_KEY = 'tool-path';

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

export class ToolPath {
  readonly profile: SetupNativeBindings;
  private readonly database: DatabaseSync;
  private readonly platform: NodeJS.Platform;
  private readonly listeners = new Set<() => void>();

  constructor(
    database: DatabaseSync,
    platform: NodeJS.Platform = process.platform,
  ) {
    this.database = database;
    this.platform = platform;
    installSetupNativeBindings(database);
    this.profile = new SetupNativeBindings(database, 'tool-path');
  }

  onChange(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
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

  profileDirectories(): string[] {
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

  initialize() {
    void terminalEnvironment.initialize();
  }

  close() {
    terminalEnvironment.close();
  }

  whenReady() {
    return terminalEnvironment.whenReady();
  }

  directories(): string[] {
    return this.read().directories;
  }

  refresh(): ToolPathDiagnostics {
    for (const listener of this.listeners) listener();
    return this.diagnostics();
  }

  diagnostics(): ToolPathDiagnostics {
    const source = terminalEnvironment.diagnostics();
    const attempt = source.attempts.findLast(
      entry => entry.step === 'login-shell',
    );
    const state: ToolPathDiagnostics['loginShell']['state'] =
      this.platform === 'win32'
        ? 'unsupported'
        : source.refresh.state === 'refreshing' && source.refresh.trigger === 'start'
          ? 'pending'
        : source.source === 'login-shell'
          ? 'resolved'
          : !attempt
            ? 'disabled'
            : attempt.state === 'timed-out'
              ? 'timed-out'
              : 'failed';
    return {
      delimiter: this.delimiter(),
      path: source.path,
      entries: source.pathEntries,
      ignored: terminalEnvironment.ignoredPathEntries(),
      loginShell: {
        state,
        shell: source.shell ?? attempt?.program ?? null,
        detail: state === 'resolved' ? null : (attempt?.detail ?? null),
        durationMs: source.durationMs ?? attempt?.durationMs ?? null,
      },
      resolvedAt: new Date().toISOString(),
    };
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
        for (const listener of this.listeners) listener();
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
        for (const listener of this.listeners) listener();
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
        for (const listener of this.listeners) listener();
      },
    };
  };
}
