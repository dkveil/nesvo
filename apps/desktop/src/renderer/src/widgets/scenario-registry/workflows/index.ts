import type { ScenarioSet } from '../scenario';
import { definitionsScenarios } from './definitions-scenarios';
import { editorScenarios } from './editor-scenarios';
import { flowsScenarios } from './flows-scenarios';

export const workflowsScenarioSet: ScenarioSet = {
  id: 'workflows',
  label: 'Workflows',
  areas: [
    {
      id: 'definitions',
      title: 'Definitions list',
      scenarios: definitionsScenarios,
    },
    { id: 'flows', title: 'Flows', scenarios: flowsScenarios },
    { id: 'editor', title: 'Graph editor', scenarios: editorScenarios },
  ],
};
