import type { DesktopApi } from '@nesvo/contracts';

export type StubBehaviour = 'pending' | 'reject';

const STUB_ERROR = 'The scenario gallery has no host. This call is a stub.';

const unimplemented = (behaviour: StubBehaviour) => () =>
  behaviour === 'pending'
    ? new Promise<never>(() => undefined)
    : Promise.reject(new Error(STUB_ERROR));

export const stubApi = (
  overrides: Partial<DesktopApi> = {},
  behaviour: StubBehaviour = 'pending',
): DesktopApi =>
  new Proxy(overrides, {
    get: (target, property) =>
      property in target
        ? target[property as keyof DesktopApi]
        : typeof property === 'symbol' || property === 'then'
          ? undefined
          : unimplemented(behaviour),
  }) as DesktopApi;
