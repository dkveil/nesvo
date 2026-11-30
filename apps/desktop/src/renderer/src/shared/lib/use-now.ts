import { useEffect, useState, useSyncExternalStore } from 'react';

export function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => {
      if (document.visibilityState === 'visible') setNow(Date.now());
    };
    const timer = window.setInterval(update, intervalMs);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [intervalMs]);
  return now;
}

const SHARED_TICK_MS = 30_000;
const sharedClock = {
  now: Date.now(),
  listeners: new Set<() => void>(),
  timer: undefined as number | undefined,
};

const tickSharedClock = () => {
  if (document.visibilityState !== 'visible') return;
  sharedClock.now = Date.now();
  for (const listener of sharedClock.listeners) listener();
};

const subscribeSharedClock = (listener: () => void) => {
  sharedClock.listeners.add(listener);
  if (sharedClock.listeners.size === 1) {
    sharedClock.now = Date.now();
    sharedClock.timer = window.setInterval(tickSharedClock, SHARED_TICK_MS);
    document.addEventListener('visibilitychange', tickSharedClock);
  }
  return () => {
    sharedClock.listeners.delete(listener);
    if (sharedClock.listeners.size > 0) return;
    window.clearInterval(sharedClock.timer);
    document.removeEventListener('visibilitychange', tickSharedClock);
  };
};

export function useSharedNow() {
  return useSyncExternalStore(subscribeSharedClock, () => sharedClock.now);
}
