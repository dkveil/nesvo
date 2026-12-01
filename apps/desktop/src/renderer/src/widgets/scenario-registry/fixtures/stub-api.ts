import type { DesktopApi } from '@nesvo/contracts';

export type StubBehaviour = 'pending' | 'reject';

const STUB_ERROR = 'The scenario gallery has no host. This call is a stub.';

const unimplemented = (behaviour: StubBehaviour) => () =>
  behaviour === 'pending'
    ? new Promise<never>(() => undefined)
    : Promise.reject(new Error(STUB_ERROR));

export const stubObject = <T extends object>(
  overrides: Partial<T>,
  behaviour: StubBehaviour,
): T =>
  new Proxy(overrides, {
    get: (target, property) =>
      property in target
        ? target[property as keyof T]
        : typeof property === 'symbol' || property === 'then'
          ? undefined
          : unimplemented(behaviour),
  }) as T;

export const stubApi = (
  overrides: Partial<DesktopApi> = {},
  behaviour: StubBehaviour = 'pending',
): DesktopApi => stubObject<DesktopApi>(overrides, behaviour);

export const stubWorkflowsApi = (
  overrides: Partial<DesktopApi['workflows']> = {},
  behaviour: StubBehaviour = 'pending',
): DesktopApi['workflows'] =>
  stubObject<DesktopApi['workflows']>(overrides, behaviour);

export const stubConfigurationApi = (
  overrides: Partial<DesktopApi['configuration']> = {},
): DesktopApi['configuration'] =>
  stubObject<DesktopApi['configuration']>(overrides, 'pending');

export const stubScheduledJobsApi = (
  overrides: Partial<DesktopApi['scheduledJobs']> = {},
): DesktopApi['scheduledJobs'] =>
  stubObject<DesktopApi['scheduledJobs']>(overrides, 'pending');

export const stubSection = <T extends object>(
  overrides: Partial<T> = {},
  behaviour: StubBehaviour = 'pending',
): T => stubObject<T>(overrides, behaviour);
