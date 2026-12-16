import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  Message,
  Session,
  type MessageKind,
  type SessionMode,
  type ProviderId,
  type SessionStatus,
  type ToolStatus,
} from '@nesvo/contracts-next';

export type SessionRecord = Session & {
  providerThreadId: string | null;
  providerInitialized: boolean;
  fullAccessGrant: string | null;
};

type Row = Record<string, unknown>;

const SESSION_SELECT = `SELECT sessions.*, EXISTS (
  SELECT 1 FROM approvals WHERE approvals.session_id = sessions.id AND approvals.status = 'pending'
) AS awaiting_approval FROM sessions`;

const MESSAGE_SELECT = `SELECT messages.*, approvals.id AS approval_id, approvals.turn_id AS approval_turn_id,
  approvals.kind AS approval_kind, approvals.title AS approval_title, approvals.subject AS approval_subject,
  approvals.detail AS approval_detail, approvals.reason AS approval_reason, approvals.status AS approval_status,
  approvals.decided_at AS approval_decided_at
  FROM messages LEFT JOIN approvals ON approvals.message_id = messages.id`;

const toApproval = (row: Row) =>
  row.approval_id
    ? {
        id: row.approval_id,
        turnId: row.approval_turn_id,
        kind: row.approval_kind,
        title: row.approval_title,
        subject: row.approval_subject,
        detail: row.approval_detail,
        reason: row.approval_reason ?? null,
        status: row.approval_status,
        decidedAt: row.approval_decided_at ?? null,
      }
    : null;

const toSession = (row: Row): SessionRecord => ({
  ...Session.parse({
    id: row.id,
    provider: row.provider,
    model: row.model,
    effort: row.effort ?? null,
    folder: row.folder,
    title: row.title,
    status: row.status,
    mode: row.mode,
    awaitingApproval: row.awaiting_approval === 1,
    createdAt: row.created_at,
    lastActivityAt: row.last_activity_at,
  }),
  providerThreadId:
    typeof row.provider_thread_id === 'string' ? row.provider_thread_id : null,
  providerInitialized: row.provider_initialized === 1,
  fullAccessGrant:
    typeof row.full_access_grant === 'string' ? row.full_access_grant : null,
});

const toMessage = (row: Row): Message =>
  Message.parse({
    id: row.id,
    sessionId: row.session_id,
    seq: row.seq,
    kind: row.kind,
    text: row.text,
    toolName: row.tool_name ?? null,
    toolStatus: row.tool_status ?? null,
    streaming: row.streaming === 1,
    mode: row.mode ?? null,
    approval: toApproval(row),
    createdAt: row.created_at,
  });

export const publicSession = (record: SessionRecord): Session =>
  Session.parse({
    id: record.id,
    provider: record.provider,
    model: record.model,
    effort: record.effort,
    folder: record.folder,
    title: record.title,
    status: record.status,
    mode: record.mode,
    awaitingApproval: record.awaitingApproval,
    createdAt: record.createdAt,
    lastActivityAt: record.lastActivityAt,
  });

export type SessionStore = ReturnType<typeof createSessionStore>;

export const createSessionStore = (database: DatabaseSync) => {
  const now = () => new Date().toISOString();
  const getSession = (id: string): SessionRecord | null => {
    const row = database
      .prepare(`${SESSION_SELECT} WHERE sessions.id = ?`)
      .get(id);
    return row ? toSession(row) : null;
  };
  const requireSession = (id: string) => {
    const session = getSession(id);
    if (!session) throw new Error(`Session ${id} is missing.`);
    return session;
  };
  const getMessage = (id: string): Message => {
    const row = database
      .prepare(`${MESSAGE_SELECT} WHERE messages.id = ?`)
      .get(id);
    if (!row) throw new Error(`Message ${id} is missing.`);
    return toMessage(row);
  };
  const transaction = <T>(work: () => T): T => {
    database.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      database.exec('COMMIT');
      return result;
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  };
  return {
    transaction,
    getSession,
    requireSession,
    getMessage,
    listSessions: () =>
      database
        .prepare(
          `${SESSION_SELECT} ORDER BY sessions.last_activity_at DESC, sessions.rowid DESC`,
        )
        .all()
        .map(toSession),
    insertSession: (input: {
      provider: ProviderId;
      model: string;
      effort: string | null;
      folder: string;
      title: string;
      providerThreadId: string | null;
      mode: SessionMode;
      fullAccessGrant: string | null;
    }) => {
      const id = randomUUID();
      const time = now();
      database
        .prepare(
          `INSERT INTO sessions (id, provider, model, effort, folder, title, status, provider_thread_id, mode, full_access_grant, created_at, last_activity_at)
           VALUES (?, ?, ?, ?, ?, ?, 'running', ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          input.provider,
          input.model,
          input.effort,
          input.folder,
          input.title,
          input.providerThreadId,
          input.mode,
          input.fullAccessGrant,
          time,
          time,
        );
      return requireSession(id);
    },
    setStatus: (id: string, status: SessionStatus, touch = true) => {
      if (touch)
        database
          .prepare(
            'UPDATE sessions SET status = ?, last_activity_at = ? WHERE id = ?',
          )
          .run(status, now(), id);
      else
        database
          .prepare('UPDATE sessions SET status = ? WHERE id = ?')
          .run(status, id);
      return requireSession(id);
    },
    setMode: (
      id: string,
      mode: SessionMode,
      fullAccessGrant: string | null,
    ) => {
      database
        .prepare(
          'UPDATE sessions SET mode = ?, full_access_grant = ? WHERE id = ?',
        )
        .run(mode, fullAccessGrant, id);
      return requireSession(id);
    },
    setThread: (id: string, threadId: string) => {
      database
        .prepare(
          'UPDATE sessions SET provider_thread_id = ?, provider_initialized = 1 WHERE id = ?',
        )
        .run(threadId, id);
      return requireSession(id);
    },
    listMessages: (sessionId: string) =>
      database
        .prepare(
          `${MESSAGE_SELECT} WHERE messages.session_id = ? ORDER BY messages.seq`,
        )
        .all(sessionId)
        .map(toMessage),
    appendMessage: (input: {
      sessionId: string;
      turnId: string | null;
      kind: MessageKind;
      text: string;
      toolName?: string | null;
      toolStatus?: ToolStatus | null;
      streaming?: boolean;
      mode?: SessionMode | null;
    }) => {
      const id = randomUUID();
      const next = database
        .prepare(
          'SELECT coalesce(max(seq), -1) + 1 AS seq FROM messages WHERE session_id = ?',
        )
        .get(input.sessionId);
      database
        .prepare(
          `INSERT INTO messages (id, session_id, seq, turn_id, kind, text, tool_name, tool_status, streaming, mode, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          input.sessionId,
          Number(next?.seq ?? 0),
          input.turnId,
          input.kind,
          input.text,
          input.toolName ?? null,
          input.toolStatus ?? null,
          input.streaming ? 1 : 0,
          input.mode ?? null,
          now(),
        );
      return getMessage(id);
    },
    updateMessage: (
      id: string,
      change: { text?: string; toolStatus?: ToolStatus; streaming?: boolean },
    ) => {
      const current = getMessage(id);
      database
        .prepare(
          'UPDATE messages SET text = ?, tool_status = ?, streaming = ? WHERE id = ?',
        )
        .run(
          change.text ?? current.text,
          change.toolStatus ?? current.toolStatus,
          (change.streaming ?? current.streaming) ? 1 : 0,
          id,
        );
      return getMessage(id);
    },
    insertTurn: (sessionId: string, mode: SessionMode) => {
      const id = randomUUID();
      database
        .prepare(
          "INSERT INTO turns (id, session_id, status, mode, started_at) VALUES (?, ?, 'running', ?, ?)",
        )
        .run(id, sessionId, mode, now());
      return id;
    },
    finishTurn: (id: string, status: string) => {
      database
        .prepare('UPDATE turns SET status = ?, ended_at = ? WHERE id = ?')
        .run(status, now(), id);
    },
    unfinishedTurns: () =>
      database
        .prepare("SELECT id, session_id FROM turns WHERE status = 'running'")
        .all()
        .map(row => ({
          id: String(row.id),
          sessionId: String(row.session_id),
        })),
    openMessages: (turnId: string) =>
      database
        .prepare(
          `${MESSAGE_SELECT} WHERE messages.turn_id = ? AND (messages.streaming = 1 OR messages.tool_status = 'running')`,
        )
        .all(turnId)
        .map(toMessage),
    activeSessions: () =>
      database
        .prepare(
          `${SESSION_SELECT} WHERE sessions.status IN ('running', 'stopping')`,
        )
        .all()
        .map(toSession),
    getView: (): string | null => {
      const row = database
        .prepare(
          "SELECT value FROM metadata WHERE key = 'view.selectedSessionId'",
        )
        .get();
      return typeof row?.value === 'string' && row.value ? row.value : null;
    },
    setView: (sessionId: string | null) => {
      database
        .prepare(
          "INSERT INTO metadata (key, value) VALUES ('view.selectedSessionId', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
        )
        .run(sessionId ?? '');
    },
  };
};
