import type { ScenarioSet } from '../scenario';
import { appearanceScenarios } from './appearance-scenarios';
import { autonomyScenarios } from './autonomy-scenarios';
import { dataScenarios } from './data-scenarios';
import { gateScenarios } from './gate-scenarios';
import { generalScenarios } from './general-scenarios';
import { integrationScenarios } from './integration-scenarios';
import { sharingScenarios } from './sharing-scenarios';
import { shellScenarios } from './shell-scenarios';
import { systemScenarios } from './system-scenarios';
import { trustScenarios } from './trust-scenarios';
import { watcherScenarios } from './watcher-scenarios';

export const settingsScenarioSet: ScenarioSet = {
  id: 'settings',
  label: 'Settings',
  areas: [
    { id: 'shell', title: 'Shell', scenarios: shellScenarios },
    { id: 'general', title: 'General', scenarios: generalScenarios },
    {
      id: 'appearance',
      title: 'Appearance, shortcuts, defaults',
      scenarios: appearanceScenarios,
    },
    { id: 'autonomy', title: 'Autonomy', scenarios: autonomyScenarios },
    {
      id: 'permissions',
      title: 'Permissions, notifications, updates, about',
      scenarios: systemScenarios,
    },
    { id: 'data', title: 'Data and privacy', scenarios: dataScenarios },
    {
      id: 'sharing',
      title: 'Sharing, features, MCP',
      scenarios: sharingScenarios,
    },
    {
      id: 'trust',
      title: 'Trust and integration pages',
      scenarios: [...trustScenarios, ...integrationScenarios, ...gateScenarios],
    },
    { id: 'watchers', title: 'Watchers', scenarios: watcherScenarios },
  ],
};
