import { createHash, randomBytes } from 'node:crypto';
import { isAbsolute } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  defaultTerminalEnvironmentSetting,
  terminalEnvironmentSettingSchema,
  type ConfigurationMutation,
  type ConfigurationValue,
  type SetupProfileEnvironment,
  type TerminalEnvironmentSetting,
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
  type ConfigurationSlot,
} from '../workflows/configuration-changes';
import type { ShellCandidate } from './capture';

export const ENVIRONMENT_DECLARATION = 'environment';
const SETTING_KEY = 'terminal-environment';
const VALUE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
export const CODE_LOADING_VARIABLES = [
  'NODE_OPTIONS',
  'LD_*',
  'DYLD_*',
  'BASH_ENV',
  'ENV',
  'GIT_SSH_COMMAND',
  'GIT_CONFIG_*',
  'PYTHONPATH',
  'PYTHONSTARTUP',
  'PERL5OPT',
  'RUBYOPT',
] as const;

const stored = z
  .strictObject({
    setting: terminalEnvironmentSettingSchema,
    revision: z.number().int().nonnegative(),
  })
  .catch({ setting: defaultTerminalEnvironmentSetting, revision: 0 });

const digest = (input: unknown) =>
  createHash('sha256').update(JSON.stringify(input)).digest('hex');

export const installEnvironmentValues = (database: DatabaseSync) => {
  database.exec(`
    CREATE TABLE IF NOT EXISTS terminal_environment_values (
      id TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )
  `);
};

export type EnvironmentChangeListener = () => void;

export class TerminalEnvironmentSettings {
  readonly profile: SetupNativeBindings;
  private readonly listeners = new Set<EnvironmentChangeListener>();

  constructor(private readonly database: DatabaseSync) {
    installSetupNativeBindings(database);
    installEnvironmentValues(database);
    this.profile = new SetupNativeBindings(database, 'terminal-environment');
  }

  onChange(listener: EnvironmentChangeListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private changed() {
    for (const listener of this.listeners) listener();
  }

  read() {
    const row = this.database
      .prepare('SELECT value FROM metadata WHERE key = ?')
      .get(SETTING_KEY);
    try {
      return stored.parse(JSON.parse(String(row?.value ?? 'null')));
    } catch {
      return stored.parse(null);
    }
  }

  setting(): TerminalEnvironmentSetting {
    return this.read().setting;
  }

  private value(id: string) {
    const row = this.database
      .prepare('SELECT value FROM terminal_environment_values WHERE id = ?')
      .get(id);
    return row ? String(row.value) : undefined;
  }

  private profileEnvironment(): SetupProfileEnvironment | null {
    try {
      const profile = activeSetupProfile(this.database);
      const declared = profile?.environment;
      if (!profile || !declared) return null;
      const id = digest([profile.path, ENVIRONMENT_DECLARATION]);
      const binding = this.profile.get(id);
      return binding &&
        !binding.revoked &&
        binding.fingerprint === this.fingerprint(declared.value, id) &&
        this.profile.passes(id)
        ? declared.value
        : null;
    } catch {
      return null;
    }
  }

  private fingerprint(value: SetupProfileEnvironment, id: string) {
    return digest([value, this.profile.get(id)?.generation ?? 0]);
  }

  shell(): ShellCandidate | null {
    const setting = this.setting().shell;
    if (setting) return { shell: setting, origin: 'setting' };
    const profile = this.profileEnvironment()?.shell;
    return profile ? { shell: profile, origin: 'profile' } : null;
  }

  additions(): Record<string, string> {
    const values: Record<string, string> = {
      ...(this.profileEnvironment()?.variables ?? {}),
    };
    for (const variable of this.setting().variables) {
      const value =
        variable.value.kind === 'stored'
          ? this.value(variable.value.id)
          : variable.value.value;
      if (value !== undefined) values[variable.name] = value;
    }
    return values;
  }

  removals(): string[] {
    return [
      ...this.setting().removeVariables,
      ...(this.profileEnvironment()?.removeVariables ?? []),
    ];
  }

  tools() {
    return [
      ...this.setting().tools.map(name => ({ name, origin: 'setting' as const })),
      ...(this.profileEnvironment()?.tools ?? []).map(name => ({
        name,
        origin: 'setting' as const,
      })),
    ];
  }

  sanitize = (mutation: ConfigurationMutation): ConfigurationMutation => {
    const draft = mutation.draft;
    if (draft?.kind !== 'terminal-environment') return mutation;
    const now = Date.now();
    const variables = draft.value.variables.map(variable => {
      if (variable.value.kind !== 'set') return variable;
      const id = randomBytes(16).toString('hex');
      this.database
        .prepare(
          'INSERT INTO terminal_environment_values (id, value, created_at) VALUES (?, ?, ?)',
        )
        .run(id, variable.value.value, now);
      return { name: variable.name, value: { kind: 'stored' as const, id } };
    });
    return {
      ...mutation,
      draft: { kind: 'terminal-environment', value: { ...draft.value, variables } },
    };
  };

  private validate = (value: ConfigurationValue) => {
    if (value.kind !== 'terminal-environment')
      throw new ConfigurationRefusal(
        'invalid-request',
        'Enter the terminal environment setting.',
      );
    const parsed = terminalEnvironmentSettingSchema.safeParse(value.value);
    if (!parsed.success)
      throw new ConfigurationRefusal(
        'invalid-request',
        parsed.error.issues[0]?.message ?? 'The setting is invalid.',
      );
    for (const variable of parsed.data.variables)
      if (variable.value.kind === 'stored' && !this.value(variable.value.id))
        throw new ConfigurationRefusal(
          'invalid-request',
          `The value of ${variable.name} is no longer stored. Enter it again.`,
        );
      else if (variable.value.kind === 'set')
        throw new ConfigurationRefusal(
          'invalid-request',
          'Variable values are stored before the change is recorded.',
        );
    if (parsed.data.shell && !isAbsolute(parsed.data.shell))
      throw new ConfigurationRefusal(
        'invalid-request',
        'Enter an absolute path to the shell.',
      );
    return { kind: 'terminal-environment' as const, value: parsed.data };
  };

  private classify(
    before: ConfigurationValue | null,
    after: ConfigurationValue,
  ): 'review' | 'authority' {
    if (after.kind !== 'terminal-environment') return 'review';
    const previous =
      before?.kind === 'terminal-environment' ? before.value : null;
    const loading = (name: string) =>
      CODE_LOADING_VARIABLES.some(pattern =>
        pattern.endsWith('*')
          ? name.toUpperCase().startsWith(pattern.slice(0, -1))
          : name.toUpperCase() === pattern,
      );
    const valueOf = (setting: TerminalEnvironmentSetting | null, name: string) =>
      JSON.stringify(
        setting?.variables.find(variable => variable.name === name)?.value ?? null,
      );
    const shellChanged = !!after.value.shell && after.value.shell !== previous?.shell;
    const loadingChanged = after.value.variables.some(
      variable =>
        loading(variable.name) &&
        (variable.value.kind === 'set' ||
          valueOf(previous, variable.name) !== JSON.stringify(variable.value)),
    );
    return shellChanged || loadingChanged ? 'authority' : 'review';
  }

  private save(value: ConfigurationValue) {
    const setting = this.validate(value).value;
    this.database
      .prepare(
        'INSERT INTO metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      )
      .run(
        SETTING_KEY,
        JSON.stringify({ setting, revision: this.read().revision + 1 }),
      );
    const kept = setting.variables.flatMap(variable =>
      variable.value.kind === 'stored' ? [variable.value.id] : [],
    );
    this.database
      .prepare(
        `DELETE FROM terminal_environment_values WHERE created_at < ? AND id NOT IN (${kept.map(() => '?').join(',') || "''"})`,
      )
      .run(Date.now() - VALUE_RETENTION_MS, ...kept);
    this.changed();
  }

  configuration(): ConfigurationSlot<void> & {
    sanitize: (mutation: ConfigurationMutation) => ConfigurationMutation;
  } {
    return {
      ...revisionedSlot(
        SETTING_KEY,
        () => {
          const { setting, revision } = this.read();
          return {
            value: { kind: 'terminal-environment', value: setting },
            revision,
          };
        },
        value => this.save(value),
        (before, after) => this.classify(before, after),
        this.validate,
      ),
      sanitize: this.sanitize,
    };
  }

  reconcile(profile: LoadedSetupProfile | null) {
    this.profile.reconcile(profile);
    this.changed();
  }

  inspectProfile: SetupReviewInspection = async (profile, entry) => {
    if (entry.key !== ENVIRONMENT_DECLARATION || !profile.environment)
      return undefined;
    const value = profile.environment.value;
    if (value.shell && !isAbsolute(value.shell))
      return `Use an absolute shell path on this computer: ${value.shell}`;
    const id = digest([profile.path, ENVIRONMENT_DECLARATION]);
    const fingerprint = this.fingerprint(value, id);
    return {
      fingerprint,
      description: [
        'Terminal environment for sessions and automations on this computer:',
        ...(value.shell ? ['• Source shell: ' + value.shell] : []),
        ...Object.keys(value.variables ?? {}).map(name =>
          CODE_LOADING_VARIABLES.some(pattern =>
            pattern.endsWith('*')
              ? name.startsWith(pattern.slice(0, -1))
              : name === pattern,
          )
            ? '• Adds variable ' +
              name +
              ' (it changes which code programs load)'
            : '• Adds variable ' + name,
        ),
        ...(value.removeVariables ?? []).map(name => '• Removes ' + name),
        ...(value.tools ?? []).map(name => '• Checks tool ' + name),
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
        this.changed();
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
        this.changed();
      },
    };
  };
}
