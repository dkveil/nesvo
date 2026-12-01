import type { ScenarioSet } from '../scenario';
import { agentReviewScenarios } from './agent-review-scenarios';
import { cleanupScenarios } from './cleanup-scenarios';
import { codeScenarios, composerScenarios } from './code-scenarios';
import {
  summaryScenarios,
  threadScenarios,
  timelineScenarios,
} from './discussion-scenarios';
import { listScenarios } from './list-scenarios';
import { panelScenarios, workspaceSidePanelScenarios } from './panel-scenarios';
import { sessionScenarios } from './session-scenarios';

export const pullRequestScenarioSet: ScenarioSet = {
  id: 'pull-requests',
  label: 'Pull requests',
  areas: [
    {
      id: 'list',
      title: 'List',
      scenarios: [...listScenarios, ...workspaceSidePanelScenarios],
    },
    { id: 'panel', title: 'Panel', scenarios: panelScenarios },
    { id: 'summary', title: 'Summary', scenarios: summaryScenarios },
    { id: 'timeline', title: 'Timeline', scenarios: timelineScenarios },
    { id: 'threads', title: 'Threads', scenarios: threadScenarios },
    {
      id: 'code',
      title: 'Code',
      scenarios: codeScenarios,
    },
    {
      id: 'agent-review',
      title: 'Agent review',
      scenarios: agentReviewScenarios,
    },
    {
      id: 'composer',
      title: 'Composer',
      scenarios: composerScenarios,
    },
    { id: 'in-session', title: 'In-session card', scenarios: sessionScenarios },
    { id: 'cleanup', title: 'Cleanup', scenarios: cleanupScenarios },
  ],
};
