import { z } from 'zod';
import { retentionDaysSchema } from './data-policy';
import { lessonSettingsSchema } from './lessons';
import { reasoningEffortSchema } from './reasoning-effort';
import { sessionTitleSchema } from './session-groups';
import { sessionWorkflowSchema } from './sessions';

export const computerSettingKeys = [
  'transcript-retention',
  'lesson-settings',
  'coordinator-wake',
] as const;
export const computerSettingKeySchema = z.enum(computerSettingKeys);
export type ComputerSettingKey = z.infer<typeof computerSettingKeySchema>;

export const computerSettingValueSchema = z.discriminatedUnion('key', [
  z.strictObject({
    key: z.literal('transcript-retention'),
    days: retentionDaysSchema,
  }),
  z.strictObject({
    key: z.literal('lesson-settings'),
    settings: lessonSettingsSchema,
  }),
  z.strictObject({
    key: z.literal('coordinator-wake'),
    enabled: z.boolean(),
  }),
]);
export type ComputerSettingValue = z.infer<typeof computerSettingValueSchema>;

export const sessionSettingKeys = [
  'title',
  'pinned',
  'archived',
  'selection',
  'workflow',
  'wake',
] as const;
export const sessionSettingKeySchema = z.enum(sessionSettingKeys);
export type SessionSettingKey = z.infer<typeof sessionSettingKeySchema>;

export const sessionSettingValueSchema = z.discriminatedUnion('key', [
  z.strictObject({ key: z.literal('title'), title: sessionTitleSchema }),
  z.strictObject({ key: z.literal('pinned'), pinned: z.boolean() }),
  z.strictObject({ key: z.literal('archived'), archived: z.boolean() }),
  z.strictObject({
    key: z.literal('selection'),
    model: z.string().trim().min(1).max(200),
    effort: reasoningEffortSchema.nullable(),
  }),
  z.strictObject({
    key: z.literal('workflow'),
    workflow: sessionWorkflowSchema.nullable(),
    reviewEveryResult: z.boolean(),
  }),
  z.strictObject({ key: z.literal('wake'), enabled: z.boolean() }),
]);
export type SessionSettingValue = z.infer<typeof sessionSettingValueSchema>;
