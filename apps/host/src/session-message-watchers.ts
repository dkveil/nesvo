import { createHmac, randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  sessionMessageWatcherDefinitionSchema,
  sessionMessageWatcherLimits as limits,
  sessionMessageWatcherLineSchema,
  type ConfigurationSource,
  type ConfigurationTarget,
  type ConfigurationValue,
  type ExternalSessionMessage,
  type SessionMessageWatcherDefinition,
  type SessionMessageWatcherInput,
  type SessionMessageWatcherReply,
  type SetupProfileDeclaration,
} from '@nesvo/contracts';
import type {
  ExternalSessionIngress,
  WatcherRouting,
} from './external-session-ingress';
import { redactLogMessage } from './log-redaction';
import {
  DirectCommandReviewError,
  inspectDirectCommand,
  runDirectCommand,
} from './process/direct-command';
import { SessionError } from './sessions/session-error';
import { afterConfigurationCommit } from './workflows/assistant-change-store';
import {
  absentConfigurationVersion,
  ConfigurationRefusal,
  type ConfigurationSlot,
  type ConfigurationWriter,
} from './workflows/configuration-changes';
import { SetupNativeBindings } from './setup-native-bindings';
import type { LoadedSetupProfile } from './setup-profile-file';
import type { SetupNativeReview } from './setup-profile-review-queue';
import { runForSeam } from './autonomy/seam';
import { permissionProject } from './sessions/claude-autonomy';

type Watchers = Extract<SessionMessageWatcherReply, { action: 'read' }>;
type Entry = Watchers['history'][number];
type Watcher = Watchers['watchers'][number];
type Actor = NonNullable<Entry['actor']>;
type Stored = {
  id: string;
  definition: string;
  revision: string;
  state: Watcher['state'];
  event_cursor: string | null;
  invalid_lines: number;
  delivered: number;
  detail: string | null;
  exit_code: number | null;
  config_revision: number;
  issue: string | null;
  restarts: number;
  runner: Watcher['runner'];
};
type Live = {
  leaseId: string | null;
  controller: AbortController;
  ends: number;
  expiry?: NodeJS.Timeout;
  retry?: NodeJS.Timeout;
  finished?: Promise<void>;
  stopped?: string;
  pending: Set<Promise<void>>;
  failures: number;
  startId: string;
  waiting?: boolean;
};
type Verified = Awaited<ReturnType<SessionMessageWatchers['inspect']>>;

export type SessionMessageWatcherPorts = {
  activeSession: (id: string) => boolean;
  groupExists?: (
    group: NonNullable<SessionMessageWatcherDefinition['titleGroup']>,
  ) => boolean;
  delivered?: (sessionId: string) => void;
  failed?: (startId: string, name: string, detail: string) => void;
  wake?: {
    list: () => Watchers['wake'];
    set: (
      input: Extract<SessionMessageWatcherInput, { action: 'wake' }>,
    ) => Promise<void>;
  };
};

const leaseDuration = 40_000;
const maximumWatchers = 20;
const maximumRunning = 4;
const viewDefinition = (row: Stored) =>
  sessionMessageWatcherDefinitionSchema.parse(JSON.parse(row.definition));
const refuse = (message: string): never => {
  throw new SessionError('invalid-request', message);
};
const actorOf = (source: ConfigurationSource): Actor =>
  source.kind === 'device'
    ? 'device'
    : source.kind === 'system'
      ? 'system'
      : 'owner';
const restartDelay = (failures: number) =>
  Math.min(
    limits.maximumRestartDelayMs,
    limits.restartDelayMs * 2 ** Math.max(0, failures - 1),
  );

export class SessionMessageWatchers {
  private readonly live = new Map<string, Live>();
  private readonly key: string;
  private closing = false;
  private readonly profile: SetupNativeBindings;
  private readonly verified = new Map<string, Verified>();

  constructor(
    private readonly database: DatabaseSync,
    private readonly ingress: ExternalSessionIngress,
    private readonly ports: SessionMessageWatcherPorts,
  ) {
    this.profile = new SetupNativeBindings(
      database,
      'session-message-watchers',
    );
    database
      .prepare(
        "INSERT OR IGNORE INTO metadata (key, value) VALUES ('watcher_key', ?)",
      )
      .run(randomUUID());
    this.key = String(
      database
        .prepare("SELECT value FROM metadata WHERE key = 'watcher_key'")
        .get()!.value,
    );
    for (const row of this.rows().filter(item => item.state === 'running')) {
      const detail = 'The host restarted. Start again to run this watcher.';
      database
        .prepare(
          "UPDATE session_message_watchers SET state = 'held', runner = NULL, detail = ? WHERE id = ?",
        )
        .run(detail, row.id);
      this.log(randomUUID(), row.id, row.revision, 'held', detail, 'system', [
        row.id,
        'restart',
      ]);
    }
    ingress.watcherAuthorization = (id, sessionId, revision) => {
      const row = this.row(id);
      if (
        !row ||
        !this.profile.passes(id) ||
        id + ':' + row.revision !== revision
      )
        return false;
      return this.ingress.watcherTargetAllowed(this.routing(row), sessionId);
    };
  }

  startWithApp(signal: AbortSignal) {
    const rows = this.rows().filter(row => {
      const definition = viewDefinition(row);
      return definition.startWithApp === true && this.profile.passes(row.id);
    });
    return Promise.allSettled(
      rows.map(row =>
        this.startByHost(row.id, signal, 'The watcher starts with the app.'),
      ),
    );
  }

  async startByHost(id: string, signal: AbortSignal, reason?: string) {
    const row = this.row(id);
    if (!row)
      throw new SessionError('not-found', 'The watcher no longer exists.');
    if (this.live.has(id)) return;
    const definition = viewDefinition(row);
    if (definition.startWithApp) {
      await this.start(randomUUID(), row, signal, 'host', 'system', reason);
      return;
    }
    await runForSeam(
      {
        category: 'watcher-start',
        key: `watcher-start/${id}/${row.revision}`,
        summary: `Started watcher "${definition.name}"`,
        scope: { project: permissionProject(definition.directory) },
      },
      async () => {
        if (this.row(id)?.revision !== row.revision)
          return 'The watcher definition changed before it could start.';
        await this.start(randomUUID(), row, signal, 'host', 'system', reason);
        return null;
      },
    );
  }

  async inspectFromProfile(
    profile: LoadedSetupProfile,
    declaration: SetupProfileDeclaration,
    definition: SessionMessageWatcherDefinition,
    signal: AbortSignal,
  ): Promise<SetupNativeReview> {
    const inspected = await this.inspect(definition, signal);
    const find = () =>
      this.rows().find(row => {
        const binding = this.profile.get(row.id);
        return (
          binding?.declaration === declaration.key &&
          binding.profile === profile.path
        );
      });
    const previous = find();
    const fingerprint = this.sign([
      inspected.revision,
      previous ? (this.profile.get(previous.id)?.generation ?? 0) : 0,
    ]);
    return {
      fingerprint,
      description: [
        'Watcher: ' + definition.name,
        'Working directory: ' + inspected.cwd,
        'Command: ' +
          JSON.stringify([inspected.executable, ...definition.command.argv]),
        definition.startWithApp
          ? 'Starts with the app after approval.'
          : 'A separate Start action is required.',
      ]
        .map(line => redactLogMessage(line))
        .join('\n'),
      accept: () => {
        const current = find();
        if (current && this.live.has(current.id))
          return refuse(
            'Stop the existing watcher before approving a changed definition.',
          );
        if (!current && this.rows().length >= maximumWatchers)
          return refuse(
            'Remove a saved watcher before saving a profile watcher.',
          );
        if (
          definition.allowedSessionIds.some(id => !this.ports.activeSession(id))
        )
          return refuse('A watcher target is no longer active.');
        const id = current?.id ?? randomUUID();
        this.save(id, definition, inspected.revision);
        this.profile.bind(
          id,
          profile,
          declaration.key,
          declaration.revision,
          fingerprint,
        );
        this.log(
          randomUUID(),
          id,
          inspected.revision,
          'approve',
          null,
          'profile',
          [profile.path, declaration.key],
        );
        afterConfigurationCommit(this.database, () => {
          void this.startByHost(id, AbortSignal.timeout(60_000)).catch(
            () => undefined,
          );
        });
      },
      applied: () => {
        const row = find();
        return (
          !!row &&
          this.profile.get(row.id)?.fingerprint === fingerprint &&
          this.profile.passes(row.id)
        );
      },
      revoke: () => {
        const row = find();
        if (!row) return;
        this.profile.revoke(row.id);
        this.stopProfileWatchers([row.id]);
      },
    };
  }

  ids() {
    return this.rows().map(row => row.id);
  }

  reconcileProfile(profile: LoadedSetupProfile | null) {
    this.stopProfileWatchers(this.profile.reconcile(profile));
  }

  configuration(signal: AbortSignal): ConfigurationWriter {
    let tail: Promise<unknown> = Promise.resolve();
    return {
      kind: 'file',
      locked: (target, work) => {
        const result = tail.then(() => work(this.slot(target, signal)));
        tail = result.catch(() => undefined);
        return result;
      },
    };
  }

  private slot(
    target: ConfigurationTarget,
    signal: AbortSignal,
  ): ConfigurationSlot<Promise<void>> {
    if (target.area !== 'watchers' || !('id' in target))
      throw new ConfigurationRefusal('invalid-request', 'Choose a watcher.');
    const id = target.id;
    const read = () => {
      const row = this.row(id);
      const value: ConfigurationValue | null = row
        ? { kind: 'watchers', value: viewDefinition(row) }
        : null;
      return {
        value,
        version: row
          ? { type: 'revision' as const, revision: row.config_revision }
          : absentConfigurationVersion,
        identity: id,
        dependencies: row?.revision ?? '',
        document: this.document(row ? viewDefinition(row) : null),
      };
    };
    return {
      read,
      prepare: ({ draft }, before) => {
        if (draft && draft.kind !== 'watchers')
          throw new ConfigurationRefusal(
            'invalid-request',
            'Choose a watcher definition.',
          );
        const definition = draft?.value ?? null;
        if (this.profile.get(id))
          throw new ConfigurationRefusal(
            'invalid-request',
            'This watcher is managed by the setup profile. Edit it in the profile.',
          );
        if (
          definition &&
          before.value === null &&
          this.rows().length >= maximumWatchers
        )
          throw new ConfigurationRefusal(
            'invalid-request',
            'Remove a saved watcher before adding another.',
          );
        const authority = !!definition;
        return {
          classification: authority ? 'authority' : 'review',
          after: {
            ...before,
            value: definition ? { kind: 'watchers', value: definition } : null,
            version: definition
              ? {
                  type: 'revision',
                  revision:
                    before.version.type === 'revision'
                      ? before.version.revision + 1
                      : 1,
                }
              : absentConfigurationVersion,
            document: this.document(definition),
          },
        };
      },
      verify: async (_from, to) => {
        if (to.value?.kind !== 'watchers') return;
        const definition = to.value.value;
        try {
          this.verified.set(
            this.sign(definition),
            await this.inspect(definition, signal),
          );
        } catch (error) {
          throw new ConfigurationRefusal(
            'invalid-request',
            error instanceof Error
              ? error.message.slice(0, 400)
              : 'The watcher command could not be verified.',
          );
        }
      },
      write: async intent => {
        const actor = actorOf(intent.record.change.source);
        const live = this.live.get(id);
        if (live) {
          live.stopped = 'The watcher definition changed.';
          clearTimeout(live.retry);
          live.controller.abort();
          await live.finished;
        }
        if (intent.to.value?.kind !== 'watchers') {
          const row = this.row(id);
          this.transaction(() => {
            this.database
              .prepare('DELETE FROM session_message_watchers WHERE id = ?')
              .run(id);
            this.log(
              randomUUID(),
              id,
              row?.revision ?? this.sign(id),
              'revoke',
              null,
              actor,
              [id, intent.record.change.id],
            );
          });
          return;
        }
        const definition = intent.to.value.value;
        const verified =
          this.verified.get(this.sign(definition)) ??
          (await this.inspect(definition, signal));
        this.transaction(() => {
          this.save(
            id,
            definition,
            verified.revision,
            intent.to.version.type === 'revision'
              ? intent.to.version.revision
              : 1,
          );
          this.log(
            randomUUID(),
            id,
            verified.revision,
            'approve',
            null,
            actor,
            [id, intent.record.change.id],
          );
        });
        afterConfigurationCommit(this.database, () => {
          void this.startByHost(id, AbortSignal.timeout(60_000)).catch(
            () => undefined,
          );
        });
      },
    };
  }

  private document(definition: SessionMessageWatcherDefinition | null) {
    if (!definition) return '';
    return JSON.stringify(
      {
        name: definition.name,
        source: definition.source,
        workingDirectory: definition.directory,
        command: [definition.command.executable, ...definition.command.argv],
        files: definition.command.files,
        destination: definition.destination,
        kinds: definition.kinds,
        defaultSessionId: definition.defaultSessionId ?? null,
        allowedSessionIds: definition.allowedSessionIds,
        titleGroup: definition.titleGroup ?? null,
        eventsPerMinute:
          definition.eventsPerMinute ?? limits.defaultEventsPerMinute,
        startWithApp: definition.startWithApp === true,
        format: definition.format ?? 'json',
        onSuccess: definition.onSuccess ?? 'restart',
        maxFailures: definition.maxFailures ?? limits.restartAttempts,
      },
      null,
      2,
    );
  }

  private save(
    id: string,
    definition: SessionMessageWatcherDefinition,
    revision: string,
    configurationRevision?: number,
  ) {
    this.database
      .prepare(
        `
      INSERT INTO session_message_watchers (id, definition, revision, state, config_revision)
      VALUES (?, ?, ?, 'idle', ?)
      ON CONFLICT(id) DO UPDATE SET definition = excluded.definition,
        revision = excluded.revision, state = 'idle', detail = NULL, exit_code = NULL,
        issue = NULL, restarts = 0, runner = NULL,
        event_cursor = CASE WHEN revision = excluded.revision THEN event_cursor ELSE NULL END,
        config_revision = COALESCE(?, session_message_watchers.config_revision + 1)
    `,
      )
      .run(
        id,
        JSON.stringify(definition),
        revision,
        configurationRevision ?? 1,
        configurationRevision ?? null,
      );
  }

  private stopProfileWatchers(ids: string[]) {
    afterConfigurationCommit(this.database, () => {
      for (const id of ids) {
        const watcher = this.live.get(id);
        if (!watcher) continue;
        watcher.stopped =
          'The profile watcher changed or its local approval was revoked.';
        clearTimeout(watcher.retry);
        watcher.controller.abort();
      }
    });
  }

  private sign(value: unknown) {
    return createHmac('sha256', this.key)
      .update(JSON.stringify(value))
      .digest('hex');
  }

  private rows() {
    return this.database
      .prepare(
        `SELECT * FROM session_message_watchers ORDER BY rowid DESC LIMIT ${maximumWatchers}`,
      )
      .all() as unknown as Stored[];
  }

  private row(id: string) {
    return this.database
      .prepare('SELECT * FROM session_message_watchers WHERE id = ?')
      .get(id) as Stored | undefined;
  }

  private log(
    id: string,
    watcherId: string,
    revision: string,
    action: Entry['action'],
    detail: string | null,
    actor: Actor,
    payload: unknown,
  ) {
    this.database
      .prepare('INSERT INTO session_message_watcher_actions VALUES (?, ?, ?)')
      .run(
        id,
        this.sign(payload),
        JSON.stringify({
          id,
          watcherId,
          revision,
          action,
          actor,
          detail,
          at: new Date().toISOString(),
        }),
      );
  }

  private previous(id: string, input: unknown) {
    const row = this.database
      .prepare(
        'SELECT payload, document FROM session_message_watcher_actions WHERE id = ?',
      )
      .get(id);
    if (row && row.payload !== this.sign(input))
      refuse('This watcher action ID is already in use.');
    return row ? (JSON.parse(String(row.document)) as Entry) : undefined;
  }

  private transaction(execute: () => void) {
    if (this.database.isTransaction) return execute();
    this.database.exec('BEGIN IMMEDIATE');
    try {
      execute();
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  private async inspect(
    definition: SessionMessageWatcherDefinition,
    signal: AbortSignal,
  ) {
    if (
      !isAbsolute(definition.directory) ||
      definition.command.files.some(path => !isAbsolute(path))
    )
      return refuse(
        'Use absolute paths for the watcher directory and artifacts.',
      );
    if (
      definition.format === 'text' &&
      (definition.command.argv.some(arg => arg.includes('<cursor>')) ||
        !definition.kinds.includes('notify'))
    )
      return refuse('Plain text sources send notifications without a cursor.');
    if (definition.allowedSessionIds.some(id => !this.ports.activeSession(id)))
      return refuse('Select active sessions on this computer.');
    if (
      definition.titleGroup &&
      this.ports.groupExists &&
      !this.ports.groupExists(definition.titleGroup)
    )
      return refuse(
        'Choose one existing session group for title routing on this computer.',
      );
    if (
      definition.command.argv.some(argument =>
        /(?:--?(?:token|password|api[-_]?key|secret|authorization)\b|:\/\/[^/\s]+@|<[a-zA-Z][a-zA-Z0-9]*>)/i.test(
          argument.replaceAll('<cursor>', ''),
        ),
      )
    )
      return refuse(
        'Use arguments without credentials. The only supported placeholder is <cursor>.',
      );
    const verified = await inspectDirectCommand(
      definition.command,
      definition.directory,
      this.sign(definition),
      this.key,
      signal,
    ).catch(error =>
      refuse(
        error instanceof DirectCommandReviewError
          ? error.message
          : 'The watcher executable, working directory or artifacts could not be verified.',
      ),
    );
    return {
      ...verified,
      revision: this.sign([definition, verified.fingerprint]),
    };
  }

  private read(): Watchers {
    return {
      action: 'read',
      wake: this.ports.wake?.list() ?? [],
      watchers: this.rows().map(row => {
        const definition = viewDefinition(row);
        return {
          id: row.id,
          revision: row.revision,
          state: row.state,
          name: definition.name,
          source: definition.source,
          defaultSessionId: definition.defaultSessionId ?? null,
          definition,
          configurationRevision: row.config_revision,
          runner: this.live.has(row.id) ? row.runner : null,
          restarts: row.restarts,
          issue: row.issue,
          invalidLines: row.invalid_lines,
          delivered: row.delivered,
          detail: row.detail,
          exitCode: row.exit_code,
        };
      }),
      history: this.database
        .prepare(
          'SELECT document FROM session_message_watcher_actions ORDER BY rowid DESC LIMIT 100',
        )
        .all()
        .map(row => JSON.parse(String(row.document)) as Entry),
    };
  }

  private renew(id: string, live: Live) {
    clearTimeout(live.expiry);
    live.ends = Date.now() + leaseDuration;
    live.expiry = setTimeout(() => {
      const current = this.live.get(id);
      if (!current) return;
      current.stopped =
        'The desktop lease expired. Start again to run this watcher.';
      clearTimeout(current.retry);
      current.controller.abort();
    }, leaseDuration);
    live.expiry.unref();
    return new Date(live.ends).toISOString();
  }

  async settings(
    input: SessionMessageWatcherInput,
    signal: AbortSignal,
  ): Promise<SessionMessageWatcherReply> {
    if (input.action === 'read') return this.read();
    if (input.action === 'renew') {
      const live = this.live.get(input.watcherId);
      const valid =
        live &&
        this.profile.passes(input.watcherId) &&
        live.leaseId === input.leaseId &&
        live.ends > Date.now() &&
        !live.controller.signal.aborted;
      return {
        action: 'renew',
        expiresAt: valid ? this.renew(input.watcherId, live) : null,
      };
    }
    if (this.closing) return refuse('The host is closing.');
    if (input.action === 'wake') {
      if (!this.ports.wake)
        return refuse('Autonomous wake is unavailable on this computer.');
      await this.ports.wake.set(input);
      return { action: 'wake' };
    }
    if (input.action === 'inspect') {
      const data = await this.inspect(input.definition, signal);
      return {
        action: 'inspect',
        cwd: data.cwd,
        executable: data.executable,
        revision: data.revision,
        argv: input.definition.command.argv.map(value =>
          redactLogMessage(value).slice(0, 4096),
        ),
      };
    }
    const earlier = this.previous(input.actionId, input);
    if (earlier) {
      if (input.action !== 'start') return { action: input.action };
      return {
        action: 'start',
        watcherId: input.watcherId,
        leaseId: null,
        expiresAt: null,
      };
    }
    if (input.action === 'approve') {
      const verified = await this.inspect(input.definition, signal);
      if (input.revision !== verified.revision)
        return refuse('The watcher changed. Review the definition again.');
      if (this.previous(input.actionId, input)) return { action: 'approve' };
      const replaced = input.watcherId ? this.row(input.watcherId) : undefined;
      if (input.watcherId && !replaced)
        throw new SessionError('not-found', 'The watcher no longer exists.');
      if (replaced && this.profile.get(replaced.id))
        return refuse(
          'This watcher is managed by the setup profile. Edit it in the profile.',
        );
      if (!replaced && this.rows().length >= maximumWatchers)
        return refuse('Remove a saved watcher first.');
      const live = replaced ? this.live.get(replaced.id) : undefined;
      if (live) {
        live.stopped = 'The watcher definition changed.';
        clearTimeout(live.retry);
        live.controller.abort();
        await live.finished;
      }
      const watcherId = replaced?.id ?? randomUUID();
      this.transaction(() => {
        this.save(watcherId, input.definition, input.revision);
        this.log(
          input.actionId,
          watcherId,
          input.revision,
          'approve',
          null,
          'owner',
          input,
        );
      });
      if (!input.definition.startWithApp)
        void this.startByHost(watcherId, signal).catch(() => undefined);
      return { action: 'approve' };
    }
    const row = this.row(input.watcherId);
    if (!row)
      throw new SessionError('not-found', 'The watcher no longer exists.');
    if (input.action === 'start') {
      if (!this.profile.passes(row.id))
        return refuse('Review the current profile watcher before starting it.');
      return this.start(
        input.actionId,
        row,
        signal,
        'desktop',
        'owner',
        null,
        input,
      );
    }
    const action = input.action;
    if (action === 'revoke' && this.profile.get(row.id))
      return refuse(
        'This watcher is managed by the profile. Edit it in Your setup.',
      );
    this.transaction(() => {
      this.log(
        input.actionId,
        row.id,
        row.revision,
        action,
        null,
        'owner',
        input,
      );
      if (action === 'revoke')
        this.database
          .prepare('DELETE FROM session_message_watchers WHERE id = ?')
          .run(row.id);
      else
        this.database
          .prepare(
            "UPDATE session_message_watchers SET state = 'held', runner = NULL, detail = ? WHERE id = ? AND state <> 'running'",
          )
          .run('Stopped by the operator.', row.id);
    });
    const live = this.live.get(row.id);
    if (live) {
      live.stopped =
        input.action === 'revoke'
          ? 'Watcher revoked.'
          : 'Stopped by the operator.';
      clearTimeout(live.retry);
      live.controller.abort();
      await live.finished;
    }
    return { action };
  }

  private routing(row: Stored): WatcherRouting {
    const definition = viewDefinition(row);
    return {
      id: row.id,
      revision: row.revision,
      destination: definition.destination,
      sessions: definition.allowedSessionIds,
      titleGroup: definition.titleGroup ?? null,
      perMinute: definition.eventsPerMinute ?? limits.defaultEventsPerMinute,
    };
  }

  private async start(
    actionId: string,
    row: Stored,
    signal: AbortSignal,
    runner: 'desktop' | 'host',
    actor: Actor,
    reason: string | null = null,
    input: unknown = [row.id, runner, actionId],
  ) {
    const definition = viewDefinition(row);
    const verified = await this.inspect(definition, signal);
    if (this.previous(actionId, input))
      return {
        action: 'start' as const,
        watcherId: row.id,
        leaseId: null,
        expiresAt: null,
      };
    if (
      verified.revision !== row.revision ||
      !this.profile.passes(row.id) ||
      this.row(row.id)?.revision !== row.revision
    )
      return refuse(
        'The watcher command or its files changed since approval. Review and approve it again before starting.',
      );
    if (
      this.closing ||
      this.live.has(row.id) ||
      this.live.size >= maximumRunning
    )
      return refuse(
        'The watcher is running or this host has no free watcher slot.',
      );
    signal.throwIfAborted();
    const live: Live = {
      leaseId: runner === 'desktop' ? randomUUID() : null,
      controller: new AbortController(),
      ends: Infinity,
      pending: new Set(),
      failures: 0,
      startId: actionId,
    };
    this.transaction(() => {
      this.database
        .prepare(
          "UPDATE session_message_watchers SET state = 'running', runner = ?, invalid_lines = 0, delivered = 0, restarts = 0, issue = NULL, detail = NULL, exit_code = NULL WHERE id = ?",
        )
        .run(runner, row.id);
      this.log(actionId, row.id, row.revision, 'start', reason, actor, input);
    });
    this.live.set(row.id, live);
    const expiresAt = live.leaseId ? this.renew(row.id, live) : null;
    this.run(row, definition, verified, live);
    return {
      action: 'start' as const,
      watcherId: row.id,
      leaseId: live.leaseId,
      expiresAt,
    };
  }

  private lineKey(row: Stored, line: string) {
    const now = Date.now();
    this.database
      .prepare('DELETE FROM session_watcher_lines WHERE expires<=?')
      .run(now);
    const fingerprint = this.sign(line);
    const seen = this.database
      .prepare(
        'SELECT event_key FROM session_watcher_lines WHERE watcher_id=? AND revision=? AND line_hash=?',
      )
      .get(row.id, row.revision, fingerprint);
    if (seen) return String(seen.event_key);
    const room = this.database
      .prepare(
        'SELECT count(*) AS n FROM session_watcher_lines WHERE watcher_id=?',
      )
      .get(row.id);
    if (Number(room?.n) >= 2048) return null;
    const key = randomUUID();
    this.database
      .prepare(
        'INSERT INTO session_watcher_lines(watcher_id,revision,line_hash,event_key,expires) VALUES(?,?,?,?,?)',
      )
      .run(row.id, row.revision, fingerprint, key, now + 10 * 60_000);
    return key;
  }

  private run(
    row: Stored,
    definition: SessionMessageWatcherDefinition,
    verified: Verified,
    live: Live,
  ) {
    const cursorEnabled = definition.command.argv.some(arg =>
      arg.includes('<cursor>'),
    );
    let acknowledges = Promise.resolve();
    let sequence = 0;
    let firstGap = Infinity;
    let partial = '';
    let skipping = false;
    let bytes = 0;
    const failureLimit = definition.maxFailures ?? limits.restartAttempts;
    const count = (
      column: 'invalid_lines' | 'delivered',
      issue?: string,
      position = sequence,
    ) => {
      if (cursorEnabled && column === 'invalid_lines')
        firstGap = Math.min(firstGap, position);
      this.database
        .prepare(
          `UPDATE session_message_watchers SET ${column} = ${column} + 1${issue ? ', issue = ?' : ''} WHERE id = ?`,
        )
        .run(...(issue ? [issue.slice(0, 400), row.id] : [row.id]));
    };
    const active = () =>
      this.live.get(row.id) === live &&
      this.profile.passes(row.id) &&
      !live.controller.signal.aborted &&
      live.ends > Date.now();
    const routing = this.routing(row);
    const post = (line: string) => {
      if (!line.trim() || !active()) return;
      const position = ++sequence;
      if (Buffer.byteLength(line) > limits.eventBytes)
        return count(
          'invalid_lines',
          `An event exceeded ${limits.eventBytes / 1024} KB and was ignored.`,
        );
      if (live.pending.size >= 32)
        return count(
          'invalid_lines',
          'Too many events were waiting for delivery. An event was ignored.',
        );
      let raw: unknown;
      try {
        raw =
          definition.format === 'text'
            ? { kind: 'notify', text: line }
            : JSON.parse(line);
      } catch {
        return count(
          'invalid_lines',
          'A line was not a JSON object. Emit one JSON object per line.',
        );
      }
      const value = sessionMessageWatcherLineSchema.safeParse(raw);
      if (!value.success)
        return count(
          'invalid_lines',
          'An event did not match the event format: ' +
            (value.error.issues[0]?.path.join('.') || 'event') +
            ' ' +
            (value.error.issues[0]?.message ?? 'is invalid') +
            '.',
        );
      if (!definition.kinds.includes(value.data.kind))
        return count(
          'invalid_lines',
          `This watcher does not allow ${value.data.kind} events.`,
        );
      if (cursorEnabled && !value.data.eventId)
        return count(
          'invalid_lines',
          'A cursor-enabled watcher requires eventId on every line.',
          position,
        );
      const eventKey = value.data.eventId ?? this.lineKey(row, line);
      if (!eventKey)
        return count(
          'invalid_lines',
          'The watcher exceeded its ten-minute deduplication window capacity.',
          position,
        );
      const { target, reason } = this.target(definition, value.data);
      const received = this.ingress
        .watcher(
          { kind: 'watcher', id: row.id, label: definition.name },
          {
            idempotencyKey: eventKey,
            kind: value.data.kind,
            source: definition.source,
            text: value.data.text,
            target,
            reason,
          },
          routing,
          active,
        )
        .then(
          reply => {
            if (reply.ok) {
              count('delivered');
              if (reply.receipt.status === 'queued' && reply.receipt.sessionId)
                this.ports.delivered?.(reply.receipt.sessionId);
            } else count('invalid_lines', reply.message, position);
            return reply.ok;
          },
          () => {
            count(
              'invalid_lines',
              'An event could not be delivered.',
              position,
            );
            return false;
          },
        );
      if (cursorEnabled) {
        acknowledges = acknowledges
          .then(async () => {
            if ((await received) && position < firstGap) {
              this.database
                .prepare(
                  'UPDATE session_message_watchers SET event_cursor = ? WHERE id = ? AND revision = ?',
                )
                .run(eventKey, row.id, row.revision);
            }
          })
          .catch(() => {
            firstGap = Math.min(firstGap, position);
          });
      }
      const delivery = (cursorEnabled ? acknowledges : received)
        .then(() => undefined)
        .catch(() => {
          firstGap = Math.min(firstGap, position);
        })
        .finally(() => {
          live.pending.delete(delivery);
        });
      live.pending.add(delivery);
    };
    const onStdout = (chunk: string) => {
      bytes += Buffer.byteLength(chunk);
      for (const [index, fragment] of chunk.split('\n').entries()) {
        if (index > 0) {
          if (!skipping) post(partial.replace(/\r$/, ''));
          partial = '';
          skipping = false;
        }
        if (skipping) continue;
        partial += fragment;
        if (Buffer.byteLength(partial) > limits.eventBytes) {
          partial = '';
          skipping = true;
          sequence++;
          count(
            'invalid_lines',
            `An event exceeded ${limits.eventBytes / 1024} KB and was ignored.`,
          );
        }
      }
      if (bytes >= definition.command.maxOutputBytes) {
        live.failures = 0;
        live.controller.abort(new Error('output-limit'));
      }
    };
    const outputLimit = () =>
      live.controller.signal.reason instanceof Error &&
      live.controller.signal.reason.message === 'output-limit';
    live.finished = Promise.resolve()
      .then(() =>
        runDirectCommand(
          definition.command,
          verified,
          { cursor: this.row(row.id)?.event_cursor ?? '' },
          live.controller.signal,
          onStdout,
        ),
      )
      .then(
        result => ({
          code: result.code,
          timedOut: result.timedOut,
          stderr: result.stderr,
        }),
        () => ({ code: null, timedOut: false, stderr: '' }),
      )
      .then(async result => {
        if (
          result.code === 0 &&
          !result.timedOut &&
          !skipping &&
          partial &&
          active()
        )
          post(partial);
        await Promise.allSettled(live.pending);
        if (
          !live.stopped &&
          !this.closing &&
          (outputLimit() || !live.controller.signal.aborted)
        ) {
          const completed =
            result.code === 0 && !result.timedOut && !outputLimit();
          if (completed && definition.onSuccess === 'once') {
            this.finish(row, live, 0, 'Watcher finished.', true);
            return;
          }
          live.failures = completed || outputLimit() ? 0 : live.failures + 1;
          if (
            live.failures < failureLimit &&
            this.row(row.id)?.revision === row.revision
          ) {
            this.restart(row, definition, live, result.code);
            return;
          }
        }
        const reason =
          live.stopped ??
          (live.failures >= failureLimit
            ? `The watcher failed ${failureLimit} times in a row. Start it again after checking the command.`
            : 'The watcher process could not be confirmed.');
        if (live.failures >= failureLimit && !this.closing && !live.stopped)
          this.ports.failed?.(live.startId, definition.name, reason);
        this.finish(
          row,
          live,
          result.code,
          [reason, redactLogMessage(result.stderr).trim().slice(0, 650)]
            .filter(Boolean)
            .join(' '),
        );
      });
  }

  private restart(
    row: Stored,
    definition: SessionMessageWatcherDefinition,
    live: Live,
    code: number | null,
  ) {
    const delay = restartDelay(Math.max(1, live.failures));
    const detail = `The command exited${code === null ? '' : ` with code ${code}`}. Restarting in ${Math.round(delay / 1000)} s.`;
    this.database
      .prepare(
        'UPDATE session_message_watchers SET restarts = restarts + 1, detail = ?, exit_code = ? WHERE id = ?',
      )
      .run(detail, code, row.id);
    this.log(randomUUID(), row.id, row.revision, 'restart', detail, 'system', [
      row.id,
      randomUUID(),
    ]);
    const next: Live = {
      ...live,
      controller: new AbortController(),
      pending: new Set(),
      waiting: true,
    };
    this.live.set(row.id, next);
    if (live.expiry) next.expiry = live.expiry;
    next.retry = setTimeout(() => {
      void (async () => {
        if (this.live.get(row.id) !== next || next.stopped || this.closing)
          return;
        next.waiting = false;
        try {
          const verified = await this.inspect(
            definition,
            next.controller.signal,
          );
          if (verified.revision !== row.revision) throw new Error('changed');
          this.run(row, definition, verified, next);
        } catch {
          this.finish(
            row,
            next,
            null,
            'The watcher command or its files changed since approval. Review and approve it again before starting.',
          );
        }
      })();
    }, delay);
    next.retry.unref();
    next.finished = new Promise<void>(resolve => {
      const done = () => resolve();
      next.controller.signal.addEventListener(
        'abort',
        () => {
          clearTimeout(next.retry);
          if (next.waiting && this.live.get(row.id) === next) {
            next.waiting = false;
            this.finish(row, next, null, next.stopped ?? 'Stopped.');
          }
          done();
        },
        { once: true },
      );
    });
  }

  private target(
    definition: SessionMessageWatcherDefinition,
    line: { sessionId?: string; title?: string },
  ): { target: ExternalSessionMessage['target'] | null; reason: string } {
    if (line.title) {
      if (!definition.titleGroup)
        return {
          target: null,
          reason: `No group for the session title "${line.title}"`,
        };
      return {
        target: {
          kind: 'title',
          title: line.title,
          group: definition.titleGroup,
        },
        reason: '',
      };
    }
    const sessionId = line.sessionId ?? definition.defaultSessionId;
    if (!sessionId)
      return {
        target: null,
        reason: 'The event names no session',
      };
    if (!definition.allowedSessionIds.includes(sessionId))
      return {
        target: null,
        reason: 'The named session is not allowed for this watcher',
      };
    return { target: { kind: 'id', sessionId }, reason: '' };
  }

  private finish(
    row: Stored,
    live: Live,
    code: number | null,
    detail: string,
    completed = false,
  ) {
    clearTimeout(live.expiry);
    clearTimeout(live.retry);
    if (this.live.get(row.id) === live) this.live.delete(row.id);
    if (!this.row(row.id)) return;
    const reason = detail.slice(0, 1024);
    this.database
      .prepare(
        'UPDATE session_message_watchers SET state = ?, runner = NULL, detail = ?, exit_code = ? WHERE id = ?',
      )
      .run(completed ? 'idle' : 'held', reason, code, row.id);
    this.log(
      randomUUID(),
      row.id,
      row.revision,
      completed ? 'stop' : 'held',
      reason,
      'system',
      [row.id, code, randomUUID()],
    );
  }

  async close() {
    this.closing = true;
    const live = [...this.live.values()];
    for (const active of live) {
      active.stopped = 'The host closed. Start again to run this watcher.';
      clearTimeout(active.retry);
      active.controller.abort();
    }
    await Promise.allSettled(live.map(active => active.finished));
  }
}
