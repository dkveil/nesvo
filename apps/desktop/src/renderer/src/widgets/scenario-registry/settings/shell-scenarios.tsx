import { SharingSettings } from '@/widgets/settings/sharing-settings';
import type { Scenario } from '../scenario';
import { localComputer, sshComputer } from '../fixtures/computers';
import { DefaultsPage } from './defaults-page';
import { GeneralPage } from './general-page';
import { settingsApi } from './settings-api';
import { SettingsFrame } from './settings-frame';
import { clickButton, fillField } from './settings-play';
import { sharingApi } from './sharing-fixtures';
import { TrustPage } from './trust-pages';

const searchSettings = (query: string) => () =>
  fillField('[aria-label="Search settings"]', query);

export const shellScenarios: Scenario[] = [
  {
    id: 'ST-01',
    name: 'Settings dialog on General, grouped navigation',
    render: context => <GeneralPage context={context} />,
  },
  {
    id: 'ST-02',
    name: 'Search with matches',
    render: context => <GeneralPage context={context} />,
    play: searchSettings('theme'),
  },
  {
    id: 'ST-03',
    name: 'Search with no match',
    render: context => <GeneralPage context={context} />,
    play: searchSettings('quantum'),
  },
  {
    id: 'ST-04',
    name: 'Busy: navigation, search and close disabled',
    render: context => <GeneralPage context={context} busy />,
  },
  {
    id: 'ST-05',
    name: 'Navigation with experimental areas hidden',
    render: context => (
      <GeneralPage
        context={context}
        api={settingsApi({
          experimentalFeatures: { mode: 'selected', areas: [] },
        })}
      />
    ),
  },
  {
    id: 'ST-06',
    name: 'Per-computer page with the computer selector',
    render: context => (
      <DefaultsPage
        context={context}
        computers={[localComputer(), sshComputer()]}
      />
    ),
  },
  {
    id: 'ST-07',
    name: 'Detail drawer open over a page',
    render: context => <TrustPage context={context} />,
    play: () => clickButton('History'),
  },
  {
    id: 'ST-08',
    name: 'Hidden experimental features notice with Show action',
    render: context => (
      <SettingsFrame
        page="sharing"
        now={context.clock.now}
        api={settingsApi({
          experimentalFeatures: { mode: 'selected', areas: [] },
          sharing: sharingApi(context),
        })}
      >
        {preload => <SharingSettings api={preload.sharing} />}
      </SettingsFrame>
    ),
  },
];
