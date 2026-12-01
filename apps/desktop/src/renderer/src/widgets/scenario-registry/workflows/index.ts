import type { ScenarioSet } from '../scenario';
import { definitionsScenarios } from './definitions-scenarios';

export const workflowsScenarioSet: ScenarioSet = {
  id: 'workflows',
  label: 'Workflows',
  areas: [
    {
      id: 'definitions',
      title: 'Definitions list',
      scenarios: definitionsScenarios,
    },
  ],
};
