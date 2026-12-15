import type { z } from 'zod';
import { hostMethods } from './host.ts';
import { providerMethods } from './providers.ts';
import { sessionMethods, viewMethods } from './sessions.ts';

export const methods = {
  ...hostMethods,
  ...providerMethods,
  ...sessionMethods,
  ...viewMethods,
} as const;

export type MethodName = keyof typeof methods;
export type MethodParams<M extends MethodName> = z.input<
  (typeof methods)[M]['params']
>;
export type MethodResult<M extends MethodName> = z.infer<
  (typeof methods)[M]['result']
>;

export const isMethodName = (value: string): value is MethodName =>
  Object.hasOwn(methods, value);
