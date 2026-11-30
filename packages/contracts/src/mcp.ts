import { z } from 'zod';
import {
  mcpFingerprintSchema,
  mcpLimits,
  mcpScopeSchema,
  mcpServerKeySchema,
} from './mcp-selection';
import { providerSchema } from './sessions';
import {
  repositoryIdentitySchema,
  repositoryTrustReviewInputSchema,
} from './repository-trust';

export const mcpTransportSchema = z.enum(['stdio', 'http', 'sse']);
export const mcpReviewBytes = 512 * 1024;

export const mcpServerSchema = z.strictObject({
  key: z.string().min(1).max(400),
  name: z.string().min(1).max(300),
  scope: mcpScopeSchema,
  transport: mcpTransportSchema.nullable(),
  summary: z.string().max(mcpLimits.summary).nullable(),
  fingerprint: mcpFingerprintSchema.nullable(),
  problem: z.string().max(mcpLimits.problem).nullable(),
});

const mcpRepositoryLaunchSchema = z.strictObject({
  kind: z.string().max(1024).optional(),
  containsShellExpansion: z.literal(true).optional(),
  requiresRawReview: z.literal(true).optional(),
  fields: z
    .array(
      z.strictObject({
        label: z.enum([
          'Command',
          'Argument',
          'Working directory',
          'Environment variable',
          'Header',
          'URL',
          'Matcher',
        ]),
        value: z.string().max(1024 * 1024),
      }),
    )
    .max(16_384),
});

const mcpRepositoryDefinitionSchema = z.strictObject({
  id: z.string().min(1).max(400),
  name: z.string().min(1).max(300),
  detail: z.string().max(mcpLimits.summary),
  launches: z.array(mcpRepositoryLaunchSchema).max(8192).optional(),
  change: z.enum(['added', 'changed', 'removed']).nullable(),
  approval: z.enum(['approved', 'withheld', 'advisory']).optional(),
});

const mcpRepositorySchema = z.strictObject({
  name: z.string().max(4096),
  status: z.enum(['empty', 'needs-trust', 'trusted', 'unavailable']),
  fingerprint: mcpFingerprintSchema,
  definitions: z.array(mcpRepositoryDefinitionSchema).max(2 * mcpLimits.listed),
  changed: z.boolean(),
  deferred: z.boolean().optional(),
  identity: repositoryIdentitySchema.optional(),
  identityRule: z
    .enum(['eligible', 'ambiguous', 'withheld', 'none', 'unverified'])
    .optional(),
  safeLoading: z.enum(['isolated', 'mcp-snapshot']).optional(),
  rawReview: z
    .strictObject({
      token: mcpFingerprintSchema,
      files: z
        .array(
          z.strictObject({
            path: z.string().min(1).max(mcpReviewBytes),
            text: z.string().min(1).max(mcpReviewBytes),
          }),
        )
        .min(1)
        .max(3 * 64 + 1),
    })
    .optional(),
});

const sessionMcpTarget = z.strictObject({
  sessionId: z.uuid(),
});

const draftMcpTarget = z.strictObject({
  provider: providerSchema,
  profileId: z.uuid().nullable().optional(),
  directory: z.string().trim().max(4096),
});

const trustReview = {
  fingerprint: mcpFingerprintSchema,
  rawReviewToken: mcpFingerprintSchema.optional(),
};

export const trustRepositoryMcpSchema = z.union([
  sessionMcpTarget.extend({
    ...trustReview,
    decision: repositoryTrustReviewInputSchema.optional(),
  }),
  draftMcpTarget.extend({
    ...trustReview,
    decision: repositoryTrustReviewInputSchema,
  }),
]);

export type McpRepositoryDefinition = z.infer<
  typeof mcpRepositoryDefinitionSchema
>;
export type McpRepositoryLaunch = z.infer<typeof mcpRepositoryLaunchSchema>;
export type TrustRepositoryMcpInput = z.infer<typeof trustRepositoryMcpSchema>;

export const mcpServerListSchema = z.strictObject({
  provider: providerSchema,
  servers: z.array(mcpServerSchema).max(mcpLimits.listed),
  configuration: z.literal('native').optional(),
  repository: mcpRepositorySchema.optional(),
  readOnlyMcp: z.enum(['approval', 'isolated']).optional(),
  issues: z.array(z.string().max(mcpLimits.problem)).max(mcpLimits.issues),
});

export const listMcpServersSchema = z.union([
  sessionMcpTarget.extend({ rawFor: mcpFingerprintSchema.optional() }),
  draftMcpTarget.extend({ rawFor: mcpFingerprintSchema.optional() }),
]);

export type McpTransport = z.infer<typeof mcpTransportSchema>;
export type McpServer = z.infer<typeof mcpServerSchema>;
export type McpServerList = z.infer<typeof mcpServerListSchema>;
export type ListMcpServersInput = z.infer<typeof listMcpServersSchema>;

export const mcpProfileTargetSchema = z.strictObject({
  provider: providerSchema,
  profileId: z.uuid().nullable().optional(),
});

export const mcpConnectionTargetSchema = z.union([
  z.strictObject({ sessionId: z.uuid() }),
  mcpProfileTargetSchema,
]);

export const mcpConnectionActionSchema = z.enum([
  'authorize',
  'reconnect',
  'logout',
]);

export const mcpConnectionRequestSchema = z.strictObject({
  target: mcpConnectionTargetSchema,
  action: z
    .strictObject({
      kind: mcpConnectionActionSchema,
      serverKey: mcpServerKeySchema,
    })
    .optional(),
  browser: z.boolean().default(false),
});

export const mcpConnectionStatusSchema = z.enum([
  'connected',
  'needs-authorization',
  'failed',
  'unavailable',
]);

export const mcpConnectionListSchema = z.strictObject({
  provider: providerSchema,
  servers: z
    .array(
      mcpServerSchema.extend({
        status: mcpConnectionStatusSchema,
        actions: z.array(mcpConnectionActionSchema).max(3),
      }),
    )
    .max(mcpLimits.listed),
  notice: z.string().max(512).optional(),
});

export type McpConnectionTarget = z.infer<typeof mcpConnectionTargetSchema>;
export type McpProfileTarget = z.infer<typeof mcpProfileTargetSchema>;
export type McpConnectionAction = z.infer<typeof mcpConnectionActionSchema>;
export type McpConnectionRequest = z.infer<typeof mcpConnectionRequestSchema>;
export type McpConnectionStatus = z.infer<typeof mcpConnectionStatusSchema>;
export type McpConnectionList = z.infer<typeof mcpConnectionListSchema>;
