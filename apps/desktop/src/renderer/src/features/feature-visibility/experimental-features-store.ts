import { useSyncExternalStore } from 'react';
import {
  defaultExperimentalFeatures,
  type ExperimentalFeatures,
} from '@nesvo/contracts';

const listeners = new Set<() => void>();
let current: ExperimentalFeatures = defaultExperimentalFeatures;
let confirmed: ExperimentalFeatures = defaultExperimentalFeatures;
let stopEvents: (() => void) | null = null;

function publish(next: ExperimentalFeatures | undefined) {
  const value = next ?? defaultExperimentalFeatures;
  if (JSON.stringify(value) === JSON.stringify(current)) return;
  current = value;
  for (const listener of listeners) listener();
}

function confirmSetting(next: ExperimentalFeatures | undefined) {
  confirmed = next ?? defaultExperimentalFeatures;
  publish(confirmed);
}

const read = () =>
  window.nesvo.configuration
    .profile({ action: 'read', values: {} })
    .then(profile => confirmSetting(profile.experimentalFeatures));

function refresh() {
  void read().catch(() => undefined);
}

function start() {
  refresh();
  stopEvents = window.nesvo.subscribe(event => {
    if (!('hostId' in event) || event.hostId !== 'local') return;
    if (
      event.type === 'host-snapshot' ||
      (event.type === 'configuration-changed' &&
        event.change.target.area === 'settings' &&
        'key' in event.change.target &&
        event.change.target.key === 'experimental-features')
    )
      refresh();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!stopEvents) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size || !stopEvents) return;
    stopEvents();
    stopEvents = null;
  };
}

export function saveExperimentalFeatures(next: ExperimentalFeatures) {
  publish(next);
  return window.nesvo.configuration
    .profile({ action: 'save', values: { experimentalFeatures: next } })
    .then(profile => confirmSetting(profile.experimentalFeatures))
    .catch(() =>
      read().catch(() => {
        if (current === next) publish(confirmed);
      }),
    );
}

export function useExperimentalFeatures() {
  return useSyncExternalStore(subscribe, () => current);
}
