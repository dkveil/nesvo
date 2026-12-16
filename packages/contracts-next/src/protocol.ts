import { z } from 'zod';

export const ErrorCode = z.enum([
  'invalid_request',
  'unknown_method',
  'invalid_params',
  'not_found',
  'invalid_folder',
  'turn_active',
  'no_active_turn',
  'provider_unavailable',
  'invalid_model',
  'mode_unavailable',
  'full_access_locked',
  'approval_mismatch',
  'approval_not_pending',
  'host_unavailable',
  'internal',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const HostError = z.object({
  code: ErrorCode,
  message: z.string(),
});
export type HostError = z.infer<typeof HostError>;

export const RequestEnvelope = z.object({
  type: z.literal('request'),
  id: z.string().min(1).max(128),
  method: z.string().min(1).max(128),
  params: z.unknown().optional(),
});
export type RequestEnvelope = z.infer<typeof RequestEnvelope>;

export const ResponseEnvelope = z.discriminatedUnion('ok', [
  z.object({
    type: z.literal('response'),
    id: z.string().nullable(),
    ok: z.literal(true),
    result: z.unknown(),
  }),
  z.object({
    type: z.literal('response'),
    id: z.string().nullable(),
    ok: z.literal(false),
    error: HostError,
  }),
]);
export type ResponseEnvelope = z.infer<typeof ResponseEnvelope>;

export class HostRequestError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'HostRequestError';
  }
}
