import type { ScenarioSet } from '../scenario';
import { detailScenarios } from './detail-scenarios';
import { editorScenarios } from './editor-scenarios';
import { listScenarios } from './list-scenarios';

export const automationsScenarioSet: ScenarioSet = {
  id: 'automations',
  label: 'Automations',
  areas: [
    {
      id: 'automations',
      title: 'Automations',
      scenarios: [
        ...listScenarios,
        ...detailScenarios,
        ...editorScenarios,
      ].sort((a, b) => a.id.localeCompare(b.id)),
    },
  ],
};
