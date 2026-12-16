import type { Migration } from './migrations.ts';

export const schemaMigrations: readonly Migration[] = [
  {
    version: 1,
    up: database => {
      database.exec(`
        CREATE TABLE metadata (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        ) STRICT;
        CREATE TABLE sessions (
          id TEXT PRIMARY KEY,
          provider TEXT NOT NULL CHECK (provider IN ('claude', 'codex')),
          model TEXT NOT NULL,
          effort TEXT,
          folder TEXT NOT NULL,
          title TEXT NOT NULL,
          status TEXT NOT NULL,
          provider_thread_id TEXT,
          provider_initialized INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          last_activity_at TEXT NOT NULL
        ) STRICT;
        CREATE INDEX sessions_by_activity ON sessions (last_activity_at DESC);
        CREATE TABLE turns (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL REFERENCES sessions (id),
          status TEXT NOT NULL,
          started_at TEXT NOT NULL,
          ended_at TEXT
        ) STRICT;
        CREATE INDEX turns_by_status ON turns (status);
        CREATE TABLE messages (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL REFERENCES sessions (id),
          seq INTEGER NOT NULL,
          turn_id TEXT REFERENCES turns (id),
          kind TEXT NOT NULL,
          text TEXT NOT NULL,
          tool_name TEXT,
          tool_status TEXT,
          streaming INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          UNIQUE (session_id, seq)
        ) STRICT;
      `);
    },
  },
  {
    version: 2,
    up: database => {
      database.exec(`
        ALTER TABLE sessions ADD COLUMN mode TEXT NOT NULL DEFAULT 'read-only';
        ALTER TABLE sessions ADD COLUMN full_access_grant TEXT;
        ALTER TABLE turns ADD COLUMN mode TEXT NOT NULL DEFAULT 'read-only';
        ALTER TABLE messages ADD COLUMN mode TEXT;
        CREATE TABLE approvals (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL REFERENCES sessions (id),
          turn_id TEXT NOT NULL REFERENCES turns (id),
          message_id TEXT NOT NULL UNIQUE REFERENCES messages (id),
          provider_request_id TEXT NOT NULL,
          kind TEXT NOT NULL,
          title TEXT NOT NULL,
          subject TEXT NOT NULL,
          detail TEXT NOT NULL,
          reason TEXT,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL,
          decided_at TEXT,
          UNIQUE (turn_id, provider_request_id)
        ) STRICT;
        CREATE INDEX approvals_by_session_status ON approvals (session_id, status);
      `);
    },
  },
];
