import type { Computer, DesktopApi } from '@nesvo/contracts';
import { McpSettings } from '@/widgets/settings/mcp-settings';
import { SharingSettings } from '@/widgets/settings/sharing-settings';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { connectionList } from './mcp-fixtures';
import { pending, resolved, settingsApi } from './settings-api';
import { SettingsFrame } from './settings-frame';
import { settingsProfiles } from './settings-fixtures';
import { sharingApi } from './sharing-fixtures';

type SharingPageProps = {
  context: ScenarioContext;
  options?: Parameters<typeof sharingApi>[1];
};

export const SharingPage = ({ context, options }: SharingPageProps) => (
  <SettingsFrame
    page="sharing"
    now={context.clock.now}
    api={settingsApi({ sharing: sharingApi(context, options) })}
  >
    {preload => <SharingSettings api={preload.sharing} />}
  </SettingsFrame>
);

type McpPageProps = {
  computer?: Computer;
  connections?: DesktopApi['mcpConnections'];
  openMcpTerminal?: DesktopApi['openMcpTerminal'];
};

export const McpPage = ({
  computer = localComputer(),
  connections = resolved(connectionList()),
  openMcpTerminal = pending,
}: McpPageProps) => (
  <SettingsFrame
    page="mcp"
    api={settingsApi({ mcpConnections: connections, openMcpTerminal })}
  >
    {() => <McpSettings computer={computer} profiles={settingsProfiles} />}
  </SettingsFrame>
);
