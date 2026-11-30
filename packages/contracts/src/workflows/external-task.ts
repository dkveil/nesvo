import { z } from 'zod';
import { externalInboxActionsSchema } from '../external-inbox';
import { directCommandSchema } from '../direct-command';
import { workflowItemSchema } from './children';

const key = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/);
const selector = z
  .string()
  .max(256)
  .regex(/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/);
export const externalTaskStepSchema = z.strictObject({
  adapter: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  item: workflowItemSchema.optional(),
  inputs: z
    .record(key, z.string().max(8192))
    .refine(v => Object.keys(v).length <= 32)
    .default({}),
  branch: z.string().min(1).max(255).optional(),
});
export const externalTaskAdapterSchema = z
  .strictObject({
    version: z.literal(1),
    effect: z.enum(['local', 'push', 'publication']),
    start: directCommandSchema,
    wait: directCommandSchema.optional(),
    status: directCommandSchema.optional(),
    cancel: directCommandSchema.optional(),
    result: directCommandSchema.optional(),
    question: directCommandSchema.optional(),
    answers: z
      .record(z.string().min(1).max(80), directCommandSchema)
      .default({}),
    markUnattended: directCommandSchema.optional(),
    pollMs: z.number().int().min(1000).max(300000).default(5000),
    taskId: selector,
    state: selector,
    cursor: selector.optional(),
    states: z.record(
      z.string().min(1).max(128),
      z.enum(['running', 'passed', 'failed', 'human', 'cancelled']),
    ),
    outputs: z.record(key, selector).default({}),
  })
  .refine(
    value => !!value.wait || !!value.status,
    'Provide a wait or status command.',
  )
  .superRefine((adapter, context) => {
    for (const [name, command] of Object.entries(adapter.answers)) {
      for (const binding of ['taskId', 'questionId', 'revision']) {
        if (!command.argv.some(arg => arg.includes('<' + binding + '>')))
          context.addIssue({
            code: 'custom',
            path: ['answers', name, 'argv'],
            message:
              'Bind <' +
              binding +
              '> so the source system can reject stale decisions.',
          });
      }
    }
  });
export const externalTaskQuestionSchema = z.strictObject({
  id: z.string().min(1).max(128),
  revision: z.string().min(1).max(128),
  title: z.string().min(1).max(160),
  body: z.string().max(4000),
  actions: externalInboxActionsSchema,
});
export type ExternalTaskAdapter = z.infer<typeof externalTaskAdapterSchema>;
export type ExternalTaskQuestion = z.infer<typeof externalTaskQuestionSchema>;
