import type { Computer, DesktopApi } from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import { ComputerSelect } from '@/entities/computer/computer-select';
import { DefaultsSettings } from '@/widgets/settings/defaults-settings';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { buildProviderStates } from '../fixtures/provider-states';
import { SettingsFrame } from './settings-frame';
import { settingsProfiles } from './settings-fixtures';

const DEFAULTS_KEY = 'nesvo.new-session-defaults.v1';

type DefaultsPageProps = {
  context: ScenarioContext;
  stored?: object;
  providerStates?: Partial<ProviderStates>;
  computers?: Computer[];
  api?: DesktopApi;
  defaultFolder?: string | null;
};

const noop = () => undefined;

export const DefaultsPage = ({
  context,
  stored,
  providerStates = {},
  computers = [localComputer()],
  api,
  defaultFolder = '~/projects/atlas-api',
}: DefaultsPageProps) => {
  const computer = computers[0]!;
  return (
    <SettingsFrame
      page="defaults"
      api={api}
      multipleComputers={computers.length > 1}
      storage={{ [DEFAULTS_KEY]: stored ? JSON.stringify(stored) : null }}
    >
      {preload => (
        <div className="space-y-4">
          <ComputerSelect
            computers={computers}
            value={computer.id}
            onChange={noop}
            aria-label="Account computer"
            className="w-52"
            hideSingle
          />
          <DefaultsSettings
            providerStates={buildProviderStates(context.clock, providerStates)}
            computerName={computer.name}
            hostId={computer.id}
            profiles={settingsProfiles}
            connected
            api={preload}
            defaultFolder={defaultFolder}
            defaultFolderSupported
            onSaveDefaultFolder={async directory => directory}
          />
        </div>
      )}
    </SettingsFrame>
  );
};
