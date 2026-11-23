import type { DatabaseSync } from 'node:sqlite';
import {
  pendingTurnQuestion,
  type ConfigurationValue,
  type Session,
} from '@nesvo/contracts';
import { derivedUuid } from './sessions/stages';
import {
  absentConfigurationVersion,
  ConfigurationRefusal,
  type ConfigurationWriter,
} from './workflows/configuration-changes';

type WakeSetting = { sessionId: string; writeCapable: boolean };
type WakePorts = {
  session: (id: string) => Session | undefined;
  isRunning: (id: string) => boolean;
  queued: (sessionId: string) => string[];
  send: (sessionId: string, messageId: string, text: string) => Promise<void>;
};

const WAKE_INTERVAL_MS = 30_000;
const WAKES_PER_HOUR = 20;
const HOUR_MS = 3_600_000;
const wakeText =
  'New external events arrived for this session. Review the external data below and continue the work it concerns.';

export const installExternalWakeTable = (database: DatabaseSync) => {
  database.exec(
    'CREATE TABLE IF NOT EXISTS external_session_wake (session_id TEXT PRIMARY KEY, write_capable INTEGER NOT NULL CHECK (write_capable IN (0, 1)), revision INTEGER NOT NULL CHECK (revision > 0))',
  );
};

export class ExternalSessionWake {
  private readonly history = new Map<string, number[]>();
  private readonly pending = new Set<string>();

  constructor(
    private readonly database: DatabaseSync,
    private readonly ports: WakePorts,
  ) {}

  list(): WakeSetting[] {
    return this.database
      .prepare(
        'SELECT session_id, write_capable FROM external_session_wake ORDER BY session_id LIMIT 64',
      )
      .all()
      .map(row => ({
        sessionId: String(row.session_id),
        writeCapable: row.write_capable === 1,
      }));
  }

  get(sessionId: string) {
    const row = this.database
      .prepare(
        'SELECT write_capable, revision FROM external_session_wake WHERE session_id = ?',
      )
      .get(sessionId);
    return row
      ? {
          writeCapable: row.write_capable === 1,
          revision: Number(row.revision),
        }
      : undefined;
  }

  blockedReason(session: Session): string | null {
    const setting = this.get(session.id);
    if (!setting) return 'Autonomous wake is off for this session.';
    if (session.mode !== 'read-only' && !setting.writeCapable)
      return 'This session can write. Allow wake for write-capable sessions to wake it.';
    return null;
  }

  signal(sessionId: string) {
    try {
      this.wake(sessionId);
    } catch {
      return;
    }
  }

  private wake(sessionId: string) {
    if (this.pending.has(sessionId)) return;
    const session = this.ports.session(sessionId);
    if (!session || session.archivedAt || this.blockedReason(session)) return;
    if (
      this.ports.isRunning(sessionId) ||
      session.queue.length ||
      session.pendingApprovals.length ||
      pendingTurnQuestion(session)
    )
      return;
    const queued = this.ports.queued(sessionId);
    if (!queued.length) return;
    const now = Date.now();
    const recent = (this.history.get(sessionId) ?? []).filter(
      at => now - at < HOUR_MS,
    );
    if (
      recent.length >= WAKES_PER_HOUR ||
      (recent.length && now - recent.at(-1)! < WAKE_INTERVAL_MS)
    )
      return;
    this.history.set(sessionId, [...recent, now]);
    this.pending.add(sessionId);
    void this.ports
      .send(sessionId, derivedUuid(queued[0]!, 'external-wake'), wakeText)
      .catch(() => undefined)
      .finally(() => this.pending.delete(sessionId));
  }

  configuration(): ConfigurationWriter {
    return {
      kind: 'database',
      open: target => {
        if (target.area !== 'external-wake' || !('id' in target))
          throw new ConfigurationRefusal(
            'invalid-request',
            'Choose a session for autonomous wake.',
          );
        const sessionId = target.id;
        const current = this.get(sessionId);
        const value: ConfigurationValue | null = current
          ? {
              kind: 'external-wake',
              value: { writeCapable: current.writeCapable },
            }
          : null;
        const document = (setting: ConfigurationValue | null) =>
          setting?.kind === 'external-wake'
            ? JSON.stringify(
                {
                  sessionId,
                  autonomousWake: true,
                  writeCapableSessions: setting.value.writeCapable,
                },
                null,
                2,
              )
            : '';
        return {
          read: () => ({
            value,
            version: current
              ? { type: 'revision', revision: current.revision }
              : absentConfigurationVersion,
            identity: sessionId,
            dependencies: '',
            document: document(value),
          }),
          prepare: ({ draft }, before) => {
            if (draft && draft.kind !== 'external-wake')
              throw new ConfigurationRefusal(
                'invalid-request',
                'Choose the wake setting.',
              );
            const session = this.ports.session(sessionId);
            if (draft && (!session || session.archivedAt))
              throw new ConfigurationRefusal(
                'invalid-request',
                'Choose an active session on this computer.',
              );
            const widening =
              draft?.kind === 'external-wake' &&
              draft.value.writeCapable &&
              !(value?.kind === 'external-wake' && value.value.writeCapable);
            return {
              classification: widening ? 'authority' : 'review',
              after: {
                ...before,
                value: draft,
                document: document(draft),
                version: draft
                  ? {
                      type: 'revision',
                      revision: (current?.revision ?? 0) + 1,
                    }
                  : absentConfigurationVersion,
              },
            };
          },
          write: ({ to }) => {
            if (to.value?.kind === 'external-wake')
              this.database
                .prepare(
                  'INSERT INTO external_session_wake (session_id, write_capable, revision) VALUES (?, ?, ?) ON CONFLICT(session_id) DO UPDATE SET write_capable = excluded.write_capable, revision = excluded.revision',
                )
                .run(
                  sessionId,
                  to.value.value.writeCapable ? 1 : 0,
                  to.version.type === 'revision' ? to.version.revision : 1,
                );
            else
              this.database
                .prepare(
                  'DELETE FROM external_session_wake WHERE session_id = ?',
                )
                .run(sessionId);
            setImmediate(() => this.signal(sessionId));
          },
        };
      },
    };
  }
}
