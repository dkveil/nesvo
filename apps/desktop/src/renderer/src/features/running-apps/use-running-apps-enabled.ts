import { useEffect, useSyncExternalStore } from 'react';

const storageKey = 'nesvo.running-apps.v1';
const listeners = new Set<() => void>();
let current = false;

function update(enabled: boolean) {
  if (current === enabled) return;
  current = enabled;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function setRunningAppsEnabled(enabled: boolean) {
  void window.nesvo.configuration
    .profile({ action: 'save', values: { runningApps: enabled } })
    .then(profile => update(profile.runningApps ?? false))
    .catch(() => undefined);
}

export function useRunningAppsEnabled(): [boolean, (enabled: boolean) => void] {
  useEffect(() => {
    const api = window.nesvo;
    const refresh = () => {
      const saved = localStorage.getItem(storageKey);
      void api.configuration
        .profile({
          action: 'seed',
          values: saved === null ? {} : { runningApps: saved === 'true' },
        })
        .then(profile => {
          if (saved !== null) localStorage.removeItem(storageKey);
          update(profile.runningApps ?? false);
        })
        .catch(() => undefined);
    };
    refresh();
    return api.subscribe(event => {
      if (!('hostId' in event) || event.hostId !== 'local') return;
      if (
        event.type === 'host-snapshot' ||
        (event.type === 'configuration-changed' &&
          event.change.target.area === 'settings' &&
          event.change.target.key === 'running-apps')
      )
        refresh();
    });
  }, []);
  return [
    useSyncExternalStore(subscribe, () => current),
    setRunningAppsEnabled,
  ];
}
