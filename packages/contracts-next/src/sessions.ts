import { z } from 'zod';
import { Approval } from './approvals.ts';
import { DEFAULT_SESSION_MODE, SessionMode } from './modes.ts';
import { ProviderId } from './providers.ts';

export const MAX_TITLE_LENGTH = 100;
export const MAX_MESSAGE_LENGTH = 32_000;

export const SessionStatus = z.enum([
  'running',
  'stopping',
  'completed',
  'stopped',
  'failed',
  'interrupted',
]);
export type SessionStatus = z.infer<typeof SessionStatus>;

export const Session = z.object({
  id: z.string(),
  provider: ProviderId,
  model: z.string(),
  effort: z.string().nullable(),
  folder: z.string(),
  title: z.string(),
  status: SessionStatus,
  mode: SessionMode,
  awaitingApproval: z.boolean(),
  createdAt: z.string(),
  lastActivityAt: z.string(),
});
export type Session = z.infer<typeof Session>;

export const ToolStatus = z.enum(['running', 'completed', 'failed']);
export type ToolStatus = z.infer<typeof ToolStatus>;

export const MessageKind = z.enum([
  'operator',
  'agent',
  'tool',
  'error',
  'notice',
  'approval',
]);
export type MessageKind = z.infer<typeof MessageKind>;

export const Message = z.object({
  id: z.string(),
  sessionId: z.string(),
  seq: z.number().int().nonnegative(),
  kind: MessageKind,
  text: z.string(),
  toolName: z.string().nullable(),
  toolStatus: ToolStatus.nullable(),
  streaming: z.boolean(),
  mode: SessionMode.nullable(),
  approval: Approval.nullable(),
  createdAt: z.string(),
});
export type Message = z.infer<typeof Message>;

const MessageText = z.string().trim().min(1).max(MAX_MESSAGE_LENGTH);
const SessionId = z.string().min(1).max(64);

export const CreateSessionParams = z
  .object({
    provider: ProviderId,
    model: z.string().min(1).max(200),
    effort: z.string().min(1).max(64).nullable(),
    folder: z.string().max(4096),
    text: MessageText,
    mode: SessionMode.default(DEFAULT_SESSION_MODE),
    confirmFullAccess: z.boolean().default(false),
  })
  .strict();
export type CreateSessionParams = z.infer<typeof CreateSessionParams>;

const SessionResult = z.object({ session: Session });

export const sessionMethods = {
  'sessions.list': {
    params: z.object({}).strict(),
    result: z.object({ sessions: z.array(Session) }),
  },
  'sessions.create': { params: CreateSessionParams, result: SessionResult },
  'sessions.get': {
    params: z.object({ sessionId: SessionId }).strict(),
    result: z.object({ session: Session, messages: z.array(Message) }),
  },
  'sessions.send': {
    params: z
      .object({
        sessionId: SessionId,
        text: MessageText,
        mode: SessionMode.optional(),
        confirmFullAccess: z.boolean().default(false),
      })
      .strict(),
    result: SessionResult,
  },
  'sessions.stop': {
    params: z.object({ sessionId: SessionId }).strict(),
    result: SessionResult,
  },
} as const;

export const viewMethods = {
  'view.get': {
    params: z.object({}).strict(),
    result: z.object({ selectedSessionId: z.string().nullable() }),
  },
  'view.select': {
    params: z.object({ sessionId: SessionId.nullable() }).strict(),
    result: z.object({ selectedSessionId: z.string().nullable() }),
  },
} as const;
