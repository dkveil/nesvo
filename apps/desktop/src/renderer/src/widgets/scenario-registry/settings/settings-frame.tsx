import { lazy, Suspense, useState, type ReactNode } from 'react';
import type { DesktopApi } from '@nesvo/contracts';
import type { SettingsPage } from '@/widgets/settings';
import { ScopedGlobals, type GlobalOverride } from './scoped-globals';
import { settingsApi } from './settings-api';

type SettingsFrameProps = {
  page: SettingsPage;
  api?: DesktopApi;
  multipleComputers?: boolean;
  overrides?: GlobalOverride[];
  storage?: Record<string, string | null>;
  now?: number;
  children: (
    api: DesktopApi,
    onBusyChange: (busy: boolean) => void,
  ) => ReactNode;
};

const noop = () => undefined;

const Settings = lazy(() =>
  import('@/widgets/settings').then(module => ({ default: module.Settings })),
);

export const SettingsFrame = ({
  page,
  api,
  multipleComputers = false,
  overrides = [],
  storage,
  now,
  children,
}: SettingsFrameProps) => {
  const [preload] = useState(() => api ?? settingsApi());
  return (
    <ScopedGlobals
      overrides={[
        { target: window, key: 'nesvo', value: preload },
        ...overrides,
      ]}
      storage={storage}
      now={now}
    >
      <Suspense>
        <Settings
          page={page}
          onPageChange={noop}
          onOpenChange={noop}
          multipleComputers={multipleComputers}
        >
          {(_page, onBusyChange) => children(preload, onBusyChange)}
        </Settings>
      </Suspense>
    </ScopedGlobals>
  );
};
