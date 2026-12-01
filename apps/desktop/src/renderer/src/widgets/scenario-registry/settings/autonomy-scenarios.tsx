import {
  computerAutonomySchema,
  type ComputerAutonomy,
} from '@nesvo/contracts';
import type { AutonomyView } from '@/features/computer-autonomy/use-computer-autonomy';
import type { Scenario, ScenarioContext } from '../scenario';
import { AutonomyPage } from './autonomy-page';
import {
  NIGHTLY_AUTOMATION_ID,
  RELEASE_SESSION_ID,
  settingsId,
} from './settings-fixtures';
import { clickButton, openLabelledMenu } from './settings-play';

const buildAutonomy = (
  context: ScenarioContext,
  overrides: Partial<ComputerAutonomy> = {},
): ComputerAutonomy =>
  computerAutonomySchema.parse({
    revision: 4,
    level: 'auto',
    overrides: [],
    source: 'desktop',
    updatedAt: context.clock.hoursAgo(2),
    resolvedToday: 6,
    waiting: 0,
    notes: [],
    ...overrides,
  });

const overrideList = (context: ScenarioContext) => [
  {
    id: settingsId(21),
    scope: { kind: 'project', root: '/Users/dev/projects/atlas-api' },
    category: null,
    level: 'full',
    createdAt: context.clock.daysAgo(3),
  },
  {
    id: settingsId(22),
    scope: { kind: 'session', sessionId: RELEASE_SESSION_ID },
    category: 'operation-approval',
    level: 'ask',
    createdAt: context.clock.daysAgo(2),
  },
  {
    id: settingsId(23),
    scope: { kind: 'automation', automationId: NIGHTLY_AUTOMATION_ID },
    category: 'worker-proposal',
    level: 'auto',
    createdAt: context.clock.daysAgo(1),
  },
  {
    id: settingsId(24),
    scope: { kind: 'workflow', name: 'release-train' },
    category: null,
    level: 'ask',
    createdAt: context.clock.hoursAgo(5),
  },
];

const liveView = (
  context: ScenarioContext,
  overrides: Partial<ComputerAutonomy> = {},
): AutonomyView => ({
  autonomy: buildAutonomy(context, overrides),
  live: true,
});

export const autonomyScenarios: Scenario[] = [
  {
    id: 'ST-28',
    name: 'Loading the autonomy level',
    render: () => <AutonomyPage view={null} loading />,
  },
  {
    id: 'ST-29',
    name: 'No computer supports autonomy',
    render: () => <AutonomyPage view={null} />,
  },
  {
    id: 'ST-30',
    name: 'Level control with the level answers disclosure',
    render: context => <AutonomyPage view={liveView(context)} />,
    play: () => clickButton('What each level answers'),
  },
  {
    id: 'ST-31',
    name: 'Snapshot warning, computer not live',
    render: context => (
      <AutonomyPage view={{ autonomy: buildAutonomy(context), live: false }} />
    ),
  },
  {
    id: 'ST-32',
    name: 'Overrides empty, everything follows the level',
    render: context => <AutonomyPage view={liveView(context)} />,
    play: () => clickButton('Overrides'),
  },
  {
    id: 'ST-33',
    name: 'Overrides list with the row action menu',
    render: context => (
      <AutonomyPage
        view={liveView(context, {
          overrides: computerAutonomySchema.shape.overrides.parse(
            overrideList(context),
          ),
        })}
      />
    ),
    play: async () => {
      await clickButton(/^Overrides/);
      await openLabelledMenu('Override actions');
    },
  },
  {
    id: 'ST-34a',
    name: 'Level saved, waiting decisions resolved',
    render: context => (
      <AutonomyPage
        view={liveView(context, { level: 'ask', waiting: 3 })}
        onExecute={async () => ({
          autonomy: buildAutonomy(context),
          resolved: 3,
        })}
      />
    ),
    play: () => clickButton('Auto'),
  },
  {
    id: 'ST-34b',
    name: 'Level saved, nothing was waiting',
    render: context => (
      <AutonomyPage
        view={liveView(context, { level: 'ask' })}
        onExecute={async () => ({
          autonomy: buildAutonomy(context),
          resolved: 0,
        })}
      />
    ),
    play: () => clickButton('Auto'),
  },
  {
    id: 'ST-35',
    name: 'Level save error',
    render: context => (
      <AutonomyPage
        view={liveView(context, { level: 'ask' })}
        onExecute={() =>
          Promise.reject(
            new Error('Studio Mac changed its level in another window.'),
          )
        }
      />
    ),
    play: () => clickButton('Auto'),
  },
  {
    id: 'ST-36',
    name: 'Confirm turning on Full',
    render: context => <AutonomyPage view={liveView(context)} />,
    play: () => clickButton('Full'),
  },
  {
    id: 'ST-37',
    name: 'Onboarding variant without overrides or the menu',
    render: context => <AutonomyPage view={liveView(context)} onboarding />,
  },
];
