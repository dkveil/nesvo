import { useEffect, useState, type ReactNode } from 'react';
import { pinnedDate } from './pinned-date';

export type GlobalOverride = {
  target: object;
  key: PropertyKey;
  value: unknown;
};

type Installed = {
  target: object;
  key: PropertyKey;
  previous: PropertyDescriptor | undefined;
};

type StorageEntries = Record<string, string | null>;

const install = (overrides: GlobalOverride[]): Installed[] =>
  overrides.map(({ target, key, value }) => {
    const previous = Object.getOwnPropertyDescriptor(target, key);
    Object.defineProperty(target, key, {
      configurable: true,
      writable: true,
      value,
    });
    return { target, key, previous };
  });

const restore = (installed: Installed[]) => {
  for (const { target, key, previous } of [...installed].reverse()) {
    if (previous) Object.defineProperty(target, key, previous);
    else Reflect.deleteProperty(target, key);
  }
};

const writeStorage = (entries: StorageEntries): StorageEntries =>
  Object.fromEntries(
    Object.entries(entries).map(([key, value]) => {
      const previous = localStorage.getItem(key);
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      return [key, previous];
    }),
  );

type ScopedGlobalsProps = {
  overrides?: GlobalOverride[];
  storage?: StorageEntries;
  now?: number;
  children: ReactNode;
};

export const ScopedGlobals = ({
  overrides = [],
  storage = {},
  now,
  children,
}: ScopedGlobalsProps) => {
  const [scope] = useState(() => ({
    installed: install(
      now == null ? overrides : [...overrides, pinnedDate(now)],
    ),
    stored: writeStorage(storage),
  }));
  useEffect(
    () => () => {
      restore(scope.installed);
      writeStorage(scope.stored);
    },
    [scope],
  );
  return children;
};
