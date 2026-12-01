import type { ScenarioSet } from '../scenario';
import { bannerScenarios, hostStatusScenarios } from './host-scenarios';
import {
  computerSettingsScenarios,
  overrideScenarios,
} from './settings-scenarios';

export const computersScenarioSet: ScenarioSet = {
  id: 'computers',
  label: 'Computers',
  areas: [
    { id: 'host-status', title: 'Host status', scenarios: hostStatusScenarios },
    { id: 'banners', title: 'Shell banners', scenarios: bannerScenarios },
    {
      id: 'overrides',
      title: 'Autonomy overrides',
      scenarios: overrideScenarios,
    },
    {
      id: 'settings',
      title: 'Computer settings and pickers',
      scenarios: computerSettingsScenarios,
    },
  ],
};
