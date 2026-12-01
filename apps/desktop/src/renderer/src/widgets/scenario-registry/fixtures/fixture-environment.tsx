import type { DesktopApi } from '@nesvo/contracts';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import type { FixtureClock } from './fixture-clock';

export const FixtureEnvironment = ({
  clock,
  api,
  children,
}: {
  clock: FixtureClock;
  api?: DesktopApi;
  children: ReactNode;
}) => {
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const nativeDate = globalThis.Date;
    const preload = Object.getOwnPropertyDescriptor(window, 'nesvo');
    globalThis.Date = new Proxy(nativeDate, {
      construct: (target, args) =>
        Reflect.construct(target, args.length ? args : [clock.now]),
      apply: () => new nativeDate(clock.now).toString(),
      get: (target, key) =>
        key === 'now' ? () => clock.now : Reflect.get(target, key),
    });
    if (api)
      Object.defineProperty(window, 'nesvo', {
        configurable: true,
        value: api,
      });
    let active = true;
    queueMicrotask(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
      globalThis.Date = nativeDate;
      if (api && preload) Object.defineProperty(window, 'nesvo', preload);
      if (api && !preload) Reflect.deleteProperty(window, 'nesvo');
    };
  }, [clock, api]);
  return ready ? children : null;
};
