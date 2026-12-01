import { useLayoutEffect, useState, type ReactNode } from 'react';
import type { DesktopApi } from '@nesvo/contracts';
import { SettingsWindowBody } from '@/shared/ui/settings-window';
import { SettingsDrawerHost } from '@/widgets/settings/settings-drawer';
import { useSettingsDrawer } from '@/widgets/settings/use-settings-drawer';
import { stubApi } from '../fixtures/stub-api';

type SettingsHarnessProps = {
  api?: DesktopApi;
  label?: string;
  children: ReactNode;
};

const installPreload = (api: DesktopApi) => {
  const previous = Object.getOwnPropertyDescriptor(window, 'nesvo');
  Object.defineProperty(window, 'nesvo', { configurable: true, value: api });
  return () => {
    if (previous) Object.defineProperty(window, 'nesvo', previous);
  };
};

export const SettingsHarness = ({
  api,
  label = 'Settings',
  children,
}: SettingsHarnessProps) => {
  const [restore] = useState(() => installPreload(api ?? stubApi()));
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const { registerDrawer } = useSettingsDrawer();

  useLayoutEffect(() => restore, [restore]);

  return (
    <div ref={setElement} className="flex h-full min-h-0 min-w-0">
      <SettingsWindowBody label={label}>
        <SettingsDrawerHost element={element} register={registerDrawer}>
          {children}
        </SettingsDrawerHost>
      </SettingsWindowBody>
    </div>
  );
};
