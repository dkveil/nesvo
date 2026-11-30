import type { ScenarioSet } from '../scenario';
import { dialogScenarios } from './dialog-scenarios';
import { listScenarios } from './list-scenarios';
import { rowScenarios } from './row-scenarios';
import { statusScenarios } from './status-scenarios';

export const sessionListScenarioSet: ScenarioSet = {
  id: 'sessions',
  label: 'Session list',
  areas: [
    { id: 'status', title: 'Status', scenarios: statusScenarios },
    { id: 'rows', title: 'Rows and groups', scenarios: rowScenarios },
    { id: 'list', title: 'List, rail and usage', scenarios: listScenarios },
    { id: 'dialogs', title: 'Dialogs and details', scenarios: dialogScenarios },
  ],
};
