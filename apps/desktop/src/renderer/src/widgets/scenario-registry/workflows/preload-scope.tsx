import { useEffect, useState, type ReactNode } from 'react';
import type { DesktopApi } from '@nesvo/contracts';

export type PreloadOverrides = {
  [Key in keyof DesktopApi]?: DesktopApi[Key] extends (
    ...args: never[]
  ) => unknown
    ? DesktopApi[Key]
    : Partial<DesktopApi[Key]>;
};

type Scope = { restore: (() => void) | null };

const isNested = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const layered = (
  overrides: Record<string, unknown>,
  fallback: () => unknown,
): unknown =>
  new Proxy(overrides, {
    get: (target, property) => {
      if (typeof property === 'symbol') return undefined;
      const base = () =>
        (fallback() as Record<string, unknown> | undefined)?.[property];
      if (!(property in target)) return base();
      const value = target[property];
      return isNested(value) ? layered(value, base) : value;
    },
  });

const install = (overrides: PreloadOverrides) => {
  const previous = Object.getOwnPropertyDescriptor(window, 'nesvo');
  Object.defineProperty(window, 'nesvo', {
    configurable: true,
    value: layered(overrides as Record<string, unknown>, () => previous?.value),
  });
  return () => {
    if (previous) Object.defineProperty(window, 'nesvo', previous);
  };
};

export const PreloadScope = ({
  overrides,
  children,
}: {
  overrides: PreloadOverrides;
  children: ReactNode;
}) => {
  const [scope] = useState<Scope>(() => ({ restore: install(overrides) }));
  useEffect(() => {
    scope.restore ??= install(overrides);
    return () => {
      scope.restore?.();
      scope.restore = null;
    };
  }, [scope, overrides]);
  return children;
};
