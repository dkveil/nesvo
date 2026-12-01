import type { ScenarioSet } from '../scenario';
import { listScenarios } from './list-scenarios';

export const pullRequestScenarioSet: ScenarioSet = {
  id: 'pull-requests',
  label: 'Pull requests',
  areas: [{ id: 'list', title: 'List', scenarios: listScenarios }],
};
