import { z } from 'zod';

export const TOOL_PATH_DIRECTORY_LIMIT = 32;

export const toolPathDirectorySchema = z
  .string()
  .trim()
  .min(1)
  .max(1024)
  .refine(value => !/[\u0000-\u001f\u007f]/.test(value), {
    message: 'Enter a directory without control characters.',
  });
export const toolPathDirectoriesSchema = z
  .array(toolPathDirectorySchema)
  .max(TOOL_PATH_DIRECTORY_LIMIT);

export const toolPathSourceSchema = z.enum([
  'setting',
  'profile',
  'login-shell',
  'inherited',
  'fallback',
]);
export type ToolPathSource = z.infer<typeof toolPathSourceSchema>;

export const toolPathDiagnosticsSchema = z.strictObject({
  delimiter: z.enum([':', ';']),
  path: z.string().max(65_536),
  entries: z
    .array(
      z.strictObject({
        directory: z.string().min(1).max(4096),
        sources: z.array(toolPathSourceSchema).min(1).max(5),
        exists: z.boolean(),
      }),
    )
    .max(512),
  ignored: z
    .array(
      z.strictObject({
        directory: z.string().max(4096),
        source: toolPathSourceSchema,
        reason: z.string().max(200),
      }),
    )
    .max(64),
  loginShell: z.strictObject({
    state: z.enum([
      'pending',
      'resolved',
      'failed',
      'timed-out',
      'disabled',
      'unsupported',
    ]),
    shell: z.string().max(4096).nullable(),
    detail: z.string().max(300).nullable(),
    durationMs: z.number().int().nonnegative().nullable(),
  }),
  resolvedAt: z.iso.datetime(),
});
export type ToolPathDiagnostics = z.infer<typeof toolPathDiagnosticsSchema>;
