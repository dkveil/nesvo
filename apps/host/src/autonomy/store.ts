import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  autonomyOverrideLimit,
  autonomyOverrideSchema,
  autonomyResolutionSchema,
  autonomySourceSchema,
  computerAutonomyLevelSchema,
  type AutonomyCategory,
  type AutonomyResolution,
} from '@nesvo/contracts';

const settingsKey = 'computer_autonomy';
const retainedResolutions = 5000;
const retainedRaised = 20_000;
const storedSchema = z.strictObject({
  revision: z.number().int().nonnegative().default(0),
  level: computerAutonomyLevelSchema.default('ask'),
  overrides: z
    .array(autonomyOverrideSchema)
    .max(autonomyOverrideLimit)
    .default([]),
  source: autonomySourceSchema.default('default'),
  updatedAt: z.iso.datetime().nullable().default(null),
});
export type StoredAutonomy = z.infer<typeof storedSchema>;

const columns =
  'id, decision_key AS key, category, level, scope, answer, summary, session_id AS sessionId, status, detail, more, undo, created_at AS createdAt';

const fromRow = (row: Record<string, unknown>): AutonomyResolution =>
  autonomyResolutionSchema.parse({
    ...row,
    scope: JSON.parse(String(row.scope)),
  });

export type ResolutionDraft = Omit<
  AutonomyResolution,
  'id' | 'createdAt' | 'detail'
>;

export class AutonomyStore {
  constructor(private readonly database: DatabaseSync) {}

  settings(): StoredAutonomy {
    const row = this.database
      .prepare('SELECT value FROM metadata WHERE key = ?')
      .get(settingsKey);
    const parsed = storedSchema.safeParse(
      typeof row?.value === 'string' ? JSON.parse(row.value) : {},
    );
    return parsed.success ? parsed.data : storedSchema.parse({});
  }

  save(settings: StoredAutonomy): void {
    this.database
      .prepare(
        'INSERT INTO metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      )
      .run(settingsKey, JSON.stringify(settings));
  }

  find(key: string): AutonomyResolution | undefined {
    const row = this.database
      .prepare(
        `SELECT ${columns} FROM autonomy_resolutions WHERE decision_key = ?`,
      )
      .get(key);
    return row ? fromRow(row) : undefined;
  }

  claim(draft: ResolutionDraft, at: string): AutonomyResolution | null {
    const id = randomUUID();
    const { changes } = this.database
      .prepare(
        'INSERT OR IGNORE INTO autonomy_resolutions (id, decision_key, category, level, scope, answer, summary, session_id, status, detail, more, undo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)',
      )
      .run(
        id,
        draft.key,
        draft.category,
        draft.level,
        JSON.stringify(draft.scope),
        draft.answer,
        draft.summary,
        draft.sessionId,
        draft.status,
        draft.more,
        draft.undo,
        at,
      );
    if (!changes) return null;
    this.database
      .prepare(
        'DELETE FROM autonomy_resolutions WHERE id IN (SELECT id FROM autonomy_resolutions ORDER BY created_at DESC, id LIMIT -1 OFFSET ?)',
      )
      .run(retainedResolutions);
    return { ...draft, id, detail: null, createdAt: at };
  }

  settle(
    id: string,
    status: 'resolved' | 'failed',
    detail: string | null,
    summary?: string,
  ): AutonomyResolution | undefined {
    this.database
      .prepare(
        'UPDATE autonomy_resolutions SET status = ?, detail = ?, summary = COALESCE(?, summary) WHERE id = ?',
      )
      .run(status, detail, summary ?? null, id);
    const row = this.database
      .prepare(`SELECT ${columns} FROM autonomy_resolutions WHERE id = ?`)
      .get(id);
    return row ? fromRow(row) : undefined;
  }

  summary(id: string): string | undefined {
    const row = this.database
      .prepare('SELECT summary FROM autonomy_resolutions WHERE id = ?')
      .get(id);
    return row ? String(row.summary) : undefined;
  }

  release(id: string): void {
    this.database
      .prepare(
        "DELETE FROM autonomy_resolutions WHERE id = ? AND status = 'resolving'",
      )
      .run(id);
  }

  resolving(): { id: string; key: string }[] {
    return this.database
      .prepare(
        "SELECT id, decision_key AS key FROM autonomy_resolutions WHERE status = 'resolving'",
      )
      .all()
      .map(row => ({ id: String(row.id), key: String(row.key) }));
  }

  interruptResolving(): void {
    this.database
      .prepare(
        "UPDATE autonomy_resolutions SET status = 'failed', detail = 'The host stopped before this decision was delivered. It was not sent again.' WHERE status = 'resolving'",
      )
      .run();
  }

  noteRaised(key: string, revision: number, at: string): void {
    const { changes } = this.database
      .prepare(
        'INSERT OR IGNORE INTO autonomy_raised (decision_key, revision, seen_at) VALUES (?, ?, ?)',
      )
      .run(key, revision, at);
    if (!changes) return;
    this.database
      .prepare(
        'DELETE FROM autonomy_raised WHERE decision_key IN (SELECT decision_key FROM autonomy_raised ORDER BY seen_at DESC, decision_key LIMIT -1 OFFSET ?)',
      )
      .run(retainedRaised);
  }

  raisedRevision(key: string): number | null {
    const row = this.database
      .prepare('SELECT revision FROM autonomy_raised WHERE decision_key = ?')
      .get(key);
    return row ? Number(row.revision) : null;
  }

  failedSince(at: string): number {
    const row = this.database
      .prepare(
        "SELECT COUNT(*) AS total FROM autonomy_resolutions WHERE status = 'failed' AND created_at >= ?",
      )
      .get(at);
    return Number(row?.total ?? 0);
  }

  history(query: {
    limit: number;
    before?: string;
    category?: AutonomyCategory;
  }): AutonomyResolution[] {
    return this.database
      .prepare(
        `SELECT ${columns} FROM autonomy_resolutions WHERE created_at < ? AND (? IS NULL OR category = ?) ORDER BY created_at DESC, id LIMIT ?`,
      )
      .all(
        query.before ?? '9999',
        query.category ?? null,
        query.category ?? null,
        query.limit,
      )
      .map(fromRow);
  }

  resolvedSince(at: string): number {
    const row = this.database
      .prepare(
        "SELECT COUNT(*) AS total FROM autonomy_resolutions WHERE status = 'resolved' AND created_at >= ?",
      )
      .get(at);
    return Number(row?.total ?? 0);
  }
}
