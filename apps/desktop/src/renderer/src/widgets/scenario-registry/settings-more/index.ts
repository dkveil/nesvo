import type { ScenarioSet } from '../scenario';
import { changeHistoryScenarios } from './change-history-scenarios';
import { codeReviewScenarios } from './code-review-scenarios';
import { computersScenarios } from './computers-scenarios';
import { devicesScenarios } from './devices-scenarios';
import { importGateScenarios } from './import-gate-scenarios';
import { inboxRulesScenarios } from './inbox-rules-scenarios';
import { lessonsScenarios } from './lessons-scenarios';
import { sessionControlScenarios } from './session-control-scenarios';
import { setupAssistantScenarios } from './setup-assistant-scenarios';
import { setupFindingsScenarios } from './setup-findings-scenarios';
import { setupProfileScenarios } from './setup-profile-scenarios';
import { trackedRepositoriesScenarios } from './tracked-repositories-scenarios';
import { worktreeRecipesScenarios } from './worktree-recipes-scenarios';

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
    {
      id: 'review',
      title: 'Code review, session control',
      scenarios: [...codeReviewScenarios, ...sessionControlScenarios],
    },
    {
      id: 'rules',
      title: 'Inbox rules, lessons, tracked repositories',
      scenarios: [
        ...inboxRulesScenarios,
        ...lessonsScenarios,
        ...trackedRepositoriesScenarios,
      ],
    },
    {
      id: 'recipes',
      title: 'Worktree recipes and branch leases',
      scenarios: worktreeRecipesScenarios,
    },
    {
      id: 'computers',
      title: 'Computers, import, gate rules',
      scenarios: [...computersScenarios, ...importGateScenarios],
    },
  ],
};
