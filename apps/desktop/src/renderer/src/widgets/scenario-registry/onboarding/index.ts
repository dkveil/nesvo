import type { ScenarioSet } from '../scenario';
import { finishScenarios } from './finish-scenarios';
import { routineScenarios } from './routine-scenarios';
import {
  autonomyScenarios,
  inboxScenarios,
  setupScenarios,
} from './setup-scenarios';
import {
  computerStepScenarios,
  importScenarios,
  providerScenarios,
  welcomeScenarios,
} from './start-scenarios';
import { workingRulesScenarios } from './working-rules-scenarios';

export const onboardingScenarioSet: ScenarioSet = {
  id: 'onboarding',
  label: 'Onboarding',
  areas: [
    { id: 'welcome', title: 'Welcome and footer', scenarios: welcomeScenarios },
    { id: 'providers', title: 'Coding agents', scenarios: providerScenarios },
    { id: 'import', title: 'Import sessions', scenarios: importScenarios },
    { id: 'computers', title: 'Computers', scenarios: computerStepScenarios },
    { id: 'setup', title: 'Your setup', scenarios: setupScenarios },
    { id: 'autonomy', title: 'Autonomy', scenarios: autonomyScenarios },
    { id: 'inbox', title: 'Your Inbox', scenarios: inboxScenarios },
    { id: 'routines', title: 'Starter routines', scenarios: routineScenarios },
    { id: 'finish', title: 'Finish', scenarios: finishScenarios },
    {
      id: 'working-rules',
      title: 'Working rules',
      scenarios: workingRulesScenarios,
    },
  ],
};
