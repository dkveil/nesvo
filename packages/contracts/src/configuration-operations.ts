import { z } from 'zod';
import {
  deleteReviewConventionSchema,
  deleteReviewerProfileSchema,
  saveReviewConventionSchema,
  saveReviewerProfileSchema,
} from './code-review';
import { externalSessionSettingsInputSchema } from './external-session-messages';
import { readonlyIntegrationInputSchema } from './readonly-integrations';
import { repositoryTrustSettingsInputSchema } from './repository-trust';
import {
  addTrackedRepositorySchema,
  removeTrackedRepositorySchema,
  reorderTrackedRepositoriesSchema,
} from './tracked-repositories';
import { providerUsageGateInputSchema } from './usage-gates';
import { worktreeProviderInputSchema } from './worktree-providers';
import { gateRulesInputSchema } from './workflows/gate-rules';
import {
  createProviderProfileSchema,
  removeProviderProfileSchema,
  renameProviderProfileSchema,
} from './provider-profiles';
import {
  deleteWorktreeRecipeSchema,
  saveWorktreeRecipeSchema,
} from './worktree-recipes';

export const configurationOperationKeys = [
  'repository-trust',
  'usage-holds',
  'integration-grants',
  'worktree-providers',
  'external-session-routes',
  'worktree-recipes',
  'tracked-repositories',
  'code-review',
  'claude-allow-rules',
  'gate-autonomy',
  'provider-profiles',
] as const;
export const configurationOperationKeySchema = z.enum(
  configurationOperationKeys,
);
export type ConfigurationOperationKey = z.infer<
  typeof configurationOperationKeySchema
>;

export const configurationOperationSchema = z.discriminatedUnion('key', [
  z.strictObject({
    key: z.literal('repository-trust'),
    input: repositoryTrustSettingsInputSchema,
  }),
  z.strictObject({
    key: z.literal('usage-holds'),
    input: providerUsageGateInputSchema,
  }),
  z.strictObject({
    key: z.literal('integration-grants'),
    input: readonlyIntegrationInputSchema,
  }),
  z.strictObject({
    key: z.literal('worktree-providers'),
    input: worktreeProviderInputSchema,
  }),
  z.strictObject({
    key: z.literal('external-session-routes'),
    input: externalSessionSettingsInputSchema,
  }),
  z.strictObject({
    key: z.literal('worktree-recipes'),
    input: z.discriminatedUnion('action', [
      z.strictObject({
        action: z.literal('save'),
        recipe: saveWorktreeRecipeSchema,
      }),
      z.strictObject({
        action: z.literal('delete'),
        recipe: deleteWorktreeRecipeSchema,
      }),
    ]),
  }),
  z.strictObject({
    key: z.literal('tracked-repositories'),
    input: z.discriminatedUnion('action', [
      z.strictObject({
        action: z.literal('add'),
        repository: addTrackedRepositorySchema,
      }),
      z.strictObject({
        action: z.literal('remove'),
        repository: removeTrackedRepositorySchema,
      }),
      z.strictObject({
        action: z.literal('reorder'),
        order: reorderTrackedRepositoriesSchema,
      }),
    ]),
  }),
  z.strictObject({
    key: z.literal('code-review'),
    input: z.discriminatedUnion('action', [
      z.strictObject({
        action: z.literal('save-profile'),
        profile: saveReviewerProfileSchema,
      }),
      z.strictObject({
        action: z.literal('delete-profile'),
        profile: deleteReviewerProfileSchema,
      }),
      z.strictObject({
        action: z.literal('save-convention'),
        convention: saveReviewConventionSchema,
      }),
      z.strictObject({
        action: z.literal('delete-convention'),
        convention: deleteReviewConventionSchema,
      }),
    ]),
  }),
  z.strictObject({
    key: z.literal('gate-autonomy'),
    input: gateRulesInputSchema,
  }),
  z.strictObject({
    key: z.literal('provider-profiles'),
    input: z.discriminatedUnion('action', [
      z.strictObject({
        action: z.literal('create'),
        profile: createProviderProfileSchema,
      }),
      z.strictObject({
        action: z.literal('rename'),
        profile: renameProviderProfileSchema,
      }),
      z.strictObject({
        action: z.literal('remove'),
        profile: removeProviderProfileSchema,
      }),
    ]),
  }),
  z.strictObject({
    key: z.literal('claude-allow-rules'),
    input: z.strictObject({ action: z.literal('remove'), id: z.uuid() }),
  }),
]);
export type ConfigurationOperation = z.infer<
  typeof configurationOperationSchema
>;
