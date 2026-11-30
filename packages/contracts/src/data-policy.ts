import { z } from 'zod';

export const restrictionsLockFile = 'restrictions.lock.json';

export const restrictionDefinitions = {
  'phone-access-allowed': {
    default: true,
    restrictive: false,
    title: 'Phone access allowed',
    help: 'Allow the desktop to open the phone gateway and pair devices.',
  },
  'remote-computers-allowed': {
    default: true,
    restrictive: false,
    title: 'Remote computers allowed',
    help: 'Allow the desktop to connect to and display remote computers.',
  },
  'notification-content': {
    default: 'full',
    restrictive: 'generic',
    title: 'Notification content',
    help: 'Generic notifications omit session names.',
  },
  'auto-mode-available': {
    default: true,
    restrictive: false,
    title: 'Auto mode available',
    help: 'Allow provider Auto mode for sessions, workflows and automations.',
  },
  'full-permission-mode-available': {
    default: true,
    restrictive: false,
    title: 'Full access mode available',
    help: 'Allow Full access where the computer and session already approve it.',
  },
  'verify-branch-leases': {
    default: false,
    restrictive: true,
    title: 'Verify branch leases',
    help: 'Require a verifiable destination for a push. Full access does not inspect commands, so it cannot enforce leases.',
  },
  'require-template-limits': {
    default: false,
    restrictive: true,
    title: 'Require declared limits for templated values',
    help: 'Require child limits for provider, model and repository values supplied by a template.',
  },
} as const;

export type RestrictionKey = keyof typeof restrictionDefinitions;
export const restrictionKeys = Object.keys(restrictionDefinitions) as [
  RestrictionKey,
  ...RestrictionKey[],
];
export const restrictionKeySchema = z.enum(restrictionKeys);
export const notificationContentSchema = z.enum(['full', 'generic']);
export const restrictionValuesSchema = z.strictObject({
  ...Object.fromEntries(
    restrictionKeys
      .filter(key => key !== 'notification-content')
      .map(key => [key, z.boolean().optional()]),
  ),
  'notification-content': notificationContentSchema.optional(),
}) as z.ZodType<
  Partial<{
    [Key in RestrictionKey]: Key extends 'notification-content'
      ? 'full' | 'generic'
      : boolean;
  }>
>;
export type RestrictionValues = z.infer<typeof restrictionValuesSchema>;
export const restrictionStatusSchema = z.strictObject({
  values: restrictionValuesSchema,
  pins: restrictionValuesSchema,
});
export type RestrictionStatus = z.infer<typeof restrictionStatusSchema>;

export function isRestrictionKey(value: string): value is RestrictionKey {
  return Object.hasOwn(restrictionDefinitions, value);
}

export const retentionDaysSchema = z.number().int().min(1).max(3650).nullable();
export const transcriptRetentionSchema = z.strictObject({
  days: retentionDaysSchema,
  purgedSessions: z.number().int().nonnegative(),
});
export type TranscriptRetention = z.infer<typeof transcriptRetentionSchema>;
export const deleteLocalDataPhrase = 'DELETE ALL NESVO DATA';

export const phoneAccessRestriction =
  'Phone access is disabled by the Phone access allowed setting.';
export const remoteComputersRestriction =
  'Remote computers are disabled by the Remote computers allowed setting.';
export const modeRestriction = (mode: 'auto' | 'full-access') =>
  mode === 'auto'
    ? 'Auto is disabled by the Auto mode available setting.'
    : 'Full access is disabled by the Full access mode available setting.';
