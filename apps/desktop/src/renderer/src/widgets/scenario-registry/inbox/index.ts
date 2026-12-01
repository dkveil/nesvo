import type { ScenarioSet } from '../scenario';
import { childWorkScenarios } from './child-work-scenarios';
import { decisionScenarios } from './decision-scenarios';

export const inboxScenarioSet: ScenarioSet = {
  id: 'inbox',
  label: 'Inbox',
  areas: [
    {
      id: 'inbox',
      title: 'Inbox',
      scenarios: [...decisionScenarios, ...childWorkScenarios],
    },
  ],
};
