import { pickerScenarios, slashScenarios } from './picker-scenarios';
import type { ScenarioSet } from '../scenario';
import { activityScenarios } from './activity-scenarios';
import { approvalScenarios } from './approval-scenarios';
import { messageScenarios } from './message-scenarios';
import { modeScenarios } from './mode-scenarios';
import { composerScenarios } from './composer-scenarios';
import { failureScenarios } from './failure-scenarios';
import { failureCauseScenarios } from './failure-cause-scenarios';
import { workerScenarios } from './worker-scenarios';
import { emptyScenarios, reviewScenarios } from './review-scenarios';
import { gapScenarios } from './gap-scenarios';

export const chatScenarioSet: ScenarioSet = {
  id: 'chat',
  label: 'Chat',
  areas: [
    { id: 'empty', title: 'Empty and new session', scenarios: emptyScenarios },
    { id: 'messages', title: 'Messages', scenarios: messageScenarios },
    {
      id: 'activity',
      title: 'Activity and streaming',
      scenarios: activityScenarios,
    },
    {
      id: 'modes',
      title: 'Modes and models',
      scenarios: [...modeScenarios, ...pickerScenarios],
    },
    {
      id: 'approvals',
      title: 'Approvals and decisions',
      scenarios: approvalScenarios,
    },
    {
      id: 'composer',
      title: 'Queue, attachments and mentions',
      scenarios: [...composerScenarios, ...slashScenarios],
    },
    {
      id: 'failures',
      title: 'Failures, recovery and limits',
      scenarios: failureScenarios,
    },
    {
      id: 'failure-causes',
      title: 'Run failure causes',
      scenarios: failureCauseScenarios,
    },
    {
      id: 'workers',
      title: 'Workers, workflows and autonomy',
      scenarios: workerScenarios,
    },
    {
      id: 'reviews',
      title: 'Results, diffs and comments',
      scenarios: reviewScenarios,
    },
    { id: 'gaps', title: 'Additional situations', scenarios: gapScenarios },
  ],
};
