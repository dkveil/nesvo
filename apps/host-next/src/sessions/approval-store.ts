import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  ApprovalKind,
  ApprovalStatus,
  Message,
} from '@nesvo/contracts-next';
import type { SessionStore } from './store.ts';

export type ApprovalRecord = {
  id: string;
  sessionId: string;
  turnId: string;
  messageId: string;
  providerRequestId: string;
  status: ApprovalStatus;
};

export type NewApproval = {
  sessionId: string;
  turnId: string;
  providerRequestId: string;
  kind: ApprovalKind;
  title: string;
  subject: string;
  detail: string;
  reason: string | null;
};

const toRecord = (row: Record<string, unknown>): ApprovalRecord => ({
  id: String(row.id),
  sessionId: String(row.session_id),
  turnId: String(row.turn_id),
  messageId: String(row.message_id),
  providerRequestId: String(row.provider_request_id),
  status: row.status as ApprovalStatus,
});

export type ApprovalStore = ReturnType<typeof createApprovalStore>;

export const createApprovalStore = (
  database: DatabaseSync,
  sessions: SessionStore,
) => {
  const select = (where: string, ...values: string[]) =>
    database
      .prepare(`SELECT * FROM approvals WHERE ${where}`)
      .all(...values)
      .map(toRecord);
  return {
    insert: (input: NewApproval): Message =>
      sessions.transaction(() => {
        const message = sessions.appendMessage({
          sessionId: input.sessionId,
          turnId: input.turnId,
          kind: 'approval',
          text: input.title,
        });
        database
          .prepare(
            `INSERT INTO approvals (id, session_id, turn_id, message_id, provider_request_id, kind, title, subject, detail, reason, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
          )
          .run(
            randomUUID(),
            input.sessionId,
            input.turnId,
            message.id,
            input.providerRequestId,
            input.kind,
            input.title,
            input.subject,
            input.detail,
            input.reason,
            new Date().toISOString(),
          );
        return sessions.getMessage(message.id);
      }),
    get: (id: string): ApprovalRecord | null => select('id = ?', id)[0] ?? null,
    byProviderRequest: (turnId: string, providerRequestId: string) =>
      select(
        'turn_id = ? AND provider_request_id = ?',
        turnId,
        providerRequestId,
      )[0] ?? null,
    pendingForTurn: (turnId: string) =>
      select("turn_id = ? AND status = 'pending'", turnId),
    pending: () => select("status = 'pending'"),
    resolve: (id: string, status: Exclude<ApprovalStatus, 'pending'>) => {
      database
        .prepare(
          "UPDATE approvals SET status = ?, decided_at = ? WHERE id = ? AND status = 'pending'",
        )
        .run(status, new Date().toISOString(), id);
      const record = select('id = ?', id)[0];
      if (!record) throw new Error(`Approval ${id} is missing.`);
      return sessions.getMessage(record.messageId);
    },
  };
};
