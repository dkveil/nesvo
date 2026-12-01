import type { ColorScheme, InterfaceZoom } from '@nesvo/contracts';
import { AppearanceSettings } from '@/widgets/settings/appearance-settings';
import { KeyboardShortcutsSettings } from '@/widgets/settings/keyboard-shortcuts-settings';
import type { Scenario } from '../scenario';
import { DefaultsPage } from './defaults-page';
import {
  pending,
  rejected,
  resolved,
  settingsApi,
  type SettingsApiOverrides,
} from './settings-api';
import { SettingsFrame } from './settings-frame';
import { readyClaudeStatus, WORK_PROFILE_ID } from './settings-fixtures';
import { clickButton, openSelect, scrollToText } from './settings-play';

const noop = () => undefined;

const reportZoom =
  (zoom: InterfaceZoom | null) => (listener: (zoom: InterfaceZoom) => void) => {
    if (zoom !== null) listener(zoom);
    return noop;
  };

const appearanceApi = ({
  scheme = 'system',
  zoom = 100,
  ...overrides
}: {
  scheme?: ColorScheme | null;
  zoom?: InterfaceZoom | null;
} & SettingsApiOverrides = {}) =>
  settingsApi({
    colorScheme: scheme ? resolved(scheme) : pending,
    onInterfaceZoomChanged: reportZoom(zoom),
    ...overrides,
  });

const appearancePage = (api = appearanceApi()) => (
  <SettingsFrame page="appearance" api={api}>
    {preload => <AppearanceSettings api={preload} />}
  </SettingsFrame>
);

const claudeKey = JSON.stringify(['local', 'Claude Code']);

const storedDefaults = (overrides: object) => ({
  provider: 'Claude Code',
  profileIds: {},
  model: null,
  mode: null,
  directory: '',
  worktree: false,
  ...overrides,
});

export const appearanceScenarios: Scenario[] = [
  {
    id: 'ST-19a',
    name: 'Theme System with its description',
    render: () => appearancePage(),
  },
  {
    id: 'ST-19b',
    name: 'Theme Light with its description',
    render: () => appearancePage(appearanceApi({ scheme: 'light' })),
  },
  {
    id: 'ST-19c',
    name: 'Theme Dark with its description',
    render: () => appearancePage(appearanceApi({ scheme: 'dark' })),
  },
  {
    id: 'ST-20',
    name: 'Theme still loading, control disabled',
    render: () => appearancePage(appearanceApi({ scheme: null })),
  },
  {
    id: 'ST-21',
    name: 'Theme save error',
    render: () =>
      appearancePage(
        appearanceApi({
          setColorScheme: rejected('The settings file is read-only.'),
        }),
      ),
    play: () => clickButton('Light'),
  },
  {
    id: 'ST-22a',
    name: 'Interface size at default, reset disabled',
    render: () => appearancePage(),
  },
  {
    id: 'ST-22b',
    name: 'Interface size zoomed',
    render: () => appearancePage(appearanceApi({ zoom: 125 })),
  },
  {
    id: 'ST-22c',
    name: 'Interface size unreadable, control disabled',
    render: () => appearancePage(appearanceApi({ zoom: null })),
  },
  {
    id: 'ST-22d',
    name: 'Interface size error',
    render: () =>
      appearancePage(
        appearanceApi({
          zoom: 125,
          setInterfaceZoom: rejected('The window is closing.'),
        }),
      ),
    play: () => clickButton('Reset'),
  },
  {
    id: 'ST-23',
    name: 'Keyboard shortcuts grouped list',
    render: () => (
      <SettingsFrame page="shortcuts">
        {() => <KeyboardShortcutsSettings />}
      </SettingsFrame>
    ),
  },
  {
    id: 'ST-24',
    name: 'Defaults with no provider, model and mode disabled',
    render: context => <DefaultsPage context={context} />,
  },
  {
    id: 'ST-25',
    name: 'Defaults with provider, account, model and mode chosen',
    render: context => (
      <DefaultsPage
        context={context}
        stored={storedDefaults({
          profileIds: { [claudeKey]: WORK_PROFILE_ID },
          model: 'opus',
          mode: 'accept-edits',
          worktree: true,
        })}
        api={settingsApi({
          claudeStatus: async () => readyClaudeStatus(context.clock),
        })}
      />
    ),
  },
  {
    id: 'ST-26',
    name: 'Stored default model absent from the catalog',
    render: context => (
      <DefaultsPage
        context={context}
        stored={storedDefaults({ model: 'claude-legacy-2', mode: 'auto' })}
      />
    ),
    play: () => openSelect('#defaults-model'),
  },
  {
    id: 'ST-27',
    name: 'Default folder row',
    render: context => (
      <DefaultsPage
        context={context}
        stored={storedDefaults({ model: 'sonnet' })}
      />
    ),
    play: () => scrollToText('Folder'),
  },
];
