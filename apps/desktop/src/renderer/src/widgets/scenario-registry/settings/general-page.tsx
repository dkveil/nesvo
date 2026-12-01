import { useEffect, type ReactNode } from 'react';
import type { Computer, DesktopApi } from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import type { SettingsPage } from '@/widgets/settings';
import { GeneralSettings } from '@/widgets/settings/general-settings';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { buildProviderStates } from '../fixtures/provider-states';
import { SettingsFrame } from './settings-frame';

type GeneralPageProps = {
  context: ScenarioContext;
  connection?: 'connecting' | 'ready' | 'unavailable';
  computer?: Computer;
  hostId?: string;
  providerStates?: Partial<ProviderStates>;
  api?: DesktopApi;
  page?: SettingsPage;
  multipleComputers?: boolean;
  busy?: boolean;
};

const noop = () => undefined;

const BusyReporter = ({
  onBusyChange,
  children,
}: {
  onBusyChange: (busy: boolean) => void;
  children: ReactNode;
}) => {
  useEffect(() => onBusyChange(true), [onBusyChange]);
  return children;
};

export const GeneralPage = ({
  context,
  connection = 'ready',
  computer = localComputer(),
  hostId = 'local',
  providerStates = {},
  api,
  page = 'general',
  multipleComputers,
  busy = false,
}: GeneralPageProps) => (
  <SettingsFrame page={page} api={api} multipleComputers={multipleComputers}>
    {(_api, onBusyChange) => {
      const settings = (
        <GeneralSettings
          connection={connection}
          computer={computer}
          hostId={hostId}
          providerStates={buildProviderStates(context.clock, providerStates)}
          onRefreshConnection={noop}
          onRefreshProvider={noop}
        />
      );
      return busy ? (
        <BusyReporter onBusyChange={onBusyChange}>{settings}</BusyReporter>
      ) : (
        settings
      );
    }}
  </SettingsFrame>
);
