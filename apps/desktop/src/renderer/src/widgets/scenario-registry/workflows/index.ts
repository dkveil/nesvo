import type { ScenarioSet } from '../scenario';
import { assistantScenarios } from './assistant-scenarios';
import { definitionsScenarios } from './definitions-scenarios';
import {
  definitionsDockScenario,
  editorDockScenario,
  sharingScenarios,
  workflowDialogScenarios,
} from './dialog-scenarios';
import { editorScenarios } from './editor-scenarios';
import { flowsScenarios } from './flows-scenarios';
import { gateScenarios } from './gate-scenarios';
import { inspectorScenarios } from './inspector-scenarios';
import { runScenarios } from './run-scenarios';

const [beforeDock, afterDock] = [
  definitionsScenarios.filter(scenario => scenario.id < 'WF-16'),
  definitionsScenarios.filter(scenario => scenario.id > 'WF-16'),
];

export const workflowsScenarioSet: ScenarioSet = {
  id: 'workflows',
  label: 'Workflows',
  areas: [
    {
      id: 'definitions',
      title: 'Definitions list',
      scenarios: [...beforeDock, definitionsDockScenario, ...afterDock],
    },
    { id: 'flows', title: 'Flows', scenarios: flowsScenarios },
    {
      id: 'editor',
      title: 'Graph editor',
      scenarios: [...editorScenarios, ...runScenarios, editorDockScenario],
    },
    {
      id: 'inspector',
      title: 'Inspector panels',
      scenarios: inspectorScenarios,
    },
    {
      id: 'dialogs',
      title: 'Dialogs, assistant, import and share',
      scenarios: [
        ...workflowDialogScenarios,
        ...assistantScenarios,
        ...sharingScenarios,
      ],
    },
    { id: 'gates', title: 'Gate and rule extras', scenarios: gateScenarios },
  ],
};
