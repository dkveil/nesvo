import type { ExperimentalFeatures } from '@nesvo/contracts';
import { FeaturesSettings } from '@/widgets/settings/features-settings';
import type { Scenario } from '../scenario';
import {
  ALL_CAPABILITIES,
  localComputer,
  sshComputer,
} from '../fixtures/computers';
import { connectionList, UNAVAILABLE_NOTICE } from './mcp-fixtures';
import { pending, rejected, resolved, settingsApi } from './settings-api';
import { SettingsFrame } from './settings-frame';
import { clickButton, fillField, scrollToText } from './settings-play';
import { activeLink, expiredLink, shareSettings } from './sharing-fixtures';
import { McpPage, SharingPage } from './sharing-pages';

const changeSite = async () => {
  await fillField(
    '[aria-label="Share site address"]',
    'https://share.atlas-labs.dev',
  );
  await clickButton('Save');
};

const revokeFirstLink = () => clickButton('Revoke');

const featuresPage = (setting: ExperimentalFeatures) => (
  <SettingsFrame
    page="features"
    api={settingsApi({ experimentalFeatures: setting })}
  >
    {() => <FeaturesSettings />}
  </SettingsFrame>
);

const withoutCapability = (capability: string) =>
  ALL_CAPABILITIES.filter(item => item !== capability);

export const sharingScenarios: Scenario[] = [
  {
    id: 'ST-103',
    name: 'Share site at the default address',
    render: context => <SharingPage context={context} />,
  },
  {
    id: 'ST-104',
    name: 'Share site fixed by the environment',
    render: context => (
      <SharingPage
        context={context}
        options={{
          site: shareSettings({
            origin: 'https://share.internal.example',
            overriddenByEnvironment: true,
          }),
        }}
      />
    ),
  },
  {
    id: 'ST-105',
    name: 'Share site custom, reset shown',
    render: context => (
      <SharingPage
        context={context}
        options={{
          site: shareSettings({ origin: 'https://share.atlas-labs.dev' }),
        }}
      />
    ),
  },
  {
    id: 'ST-106a',
    name: 'Share site saved',
    render: context => (
      <SharingPage
        context={context}
        options={{
          setOrigin: resolved(
            shareSettings({ origin: 'https://share.atlas-labs.dev' }),
          ),
        }}
      />
    ),
    play: changeSite,
  },
  {
    id: 'ST-106b',
    name: 'Share site save error',
    render: context => (
      <SharingPage
        context={context}
        options={{
          setOrigin: rejected(
            'The share site did not answer at https://share.atlas-labs.dev.',
          ),
        }}
      />
    ),
    play: changeSite,
  },
  {
    id: 'ST-107',
    name: 'No shared links',
    render: context => (
      <SharingPage context={context} options={{ stored: [] }} />
    ),
  },
  {
    id: 'ST-108',
    name: 'Shared link, active',
    render: context => <SharingPage context={context} />,
  },
  {
    id: 'ST-109',
    name: 'Shared link, expired',
    render: context => (
      <SharingPage
        context={context}
        options={{ stored: [activeLink(context), expiredLink(context)] }}
      />
    ),
  },
  {
    id: 'ST-110',
    name: 'Confirm revoking a shared link',
    render: context => <SharingPage context={context} />,
    play: revokeFirstLink,
  },
  {
    id: 'ST-111',
    name: 'Revoke error',
    render: context => (
      <SharingPage
        context={context}
        options={{
          revoke: rejected('The share site refused the revoke token.'),
        }}
      />
    ),
    play: async () => {
      await revokeFirstLink();
      await clickButton('Revoke link', '[role="alertdialog"]');
    },
  },
  {
    id: 'ST-112',
    name: 'Features, show all experimental on, switches locked',
    render: () => featuresPage({ mode: 'all' }),
  },
  {
    id: 'ST-113',
    name: 'Features, per-area switches',
    render: () =>
      featuresPage({ mode: 'selected', areas: ['workflows', 'costs'] }),
  },
  {
    id: 'ST-114a',
    name: 'Features, development-only area description',
    render: () => featuresPage({ mode: 'selected', areas: [] }),
    play: () => scrollToText('Shown in development builds only.'),
  },
  {
    id: 'ST-115',
    name: 'Features, other feature areas',
    render: () => featuresPage({ mode: 'selected', areas: [] }),
    play: () => scrollToText('Other feature areas'),
  },
  {
    id: 'ST-116',
    name: 'MCP, provider and profile rows',
    render: () => <McpPage />,
  },
  {
    id: 'ST-117',
    name: 'MCP, computer not connected',
    render: () => (
      <McpPage computer={localComputer({ status: 'disconnected' })} />
    ),
  },
  {
    id: 'ST-118',
    name: 'MCP, host unsupported',
    render: () => (
      <McpPage
        computer={localComputer({
          capabilities: withoutCapability('mcp-auth'),
        })}
      />
    ),
  },
  {
    id: 'ST-119',
    name: 'MCP, status unavailable on local with terminal action',
    render: () => (
      <McpPage connections={resolved(connectionList(UNAVAILABLE_NOTICE))} />
    ),
  },
  {
    id: 'ST-120',
    name: 'MCP, status unavailable on remote',
    render: () => (
      <McpPage
        computer={sshComputer()}
        connections={resolved(connectionList(UNAVAILABLE_NOTICE))}
      />
    ),
  },
  {
    id: 'ST-121',
    name: 'MCP terminal error',
    render: () => (
      <McpPage
        connections={resolved(connectionList(UNAVAILABLE_NOTICE))}
        openMcpTerminal={rejected('No terminal app was found.')}
      />
    ),
    play: () => clickButton('Open in terminal'),
  },
  {
    id: 'ST-122',
    name: 'MCP first check loading',
    render: () => <McpPage connections={pending} />,
  },
  {
    id: 'ST-123',
    name: 'MCP connection list',
    render: () => (
      <McpPage
        connections={resolved(
          connectionList(
            'Connection states come from Claude Code on Studio Mac.',
          ),
        )}
      />
    ),
  },
];
