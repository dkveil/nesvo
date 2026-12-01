import type { ScenarioSet } from '../scenario';
import { changeHistoryScenarios } from './change-history-scenarios';
import { devicesScenarios } from './devices-scenarios';
import { setupAssistantScenarios } from './setup-assistant-scenarios';
import { setupFindingsScenarios } from './setup-findings-scenarios';
import { setupProfileScenarios } from './setup-profile-scenarios';

export const settingsMoreScenarioSet: ScenarioSet = {
  id: 'settings-more',
  label: 'Settings',
  areas: [
    {
      id: 'setup',
      title: 'Your setup and detected setup',
      scenarios: [
        ...setupProfileScenarios,
        ...setupFindingsScenarios,
        ...setupAssistantScenarios,
      ],
    },
    {
      id: 'history',
      title: 'Change history, devices, phone',
      scenarios: [...changeHistoryScenarios, ...devicesScenarios],
    },
  ],
};
