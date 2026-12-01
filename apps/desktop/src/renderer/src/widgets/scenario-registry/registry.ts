import { automationsScenarioSet } from './automations';
import { chatScenarioSet } from './chat';
import { computersScenarioSet } from './computers';
import { costsScenarioSet } from './costs';
import { createFixtureClock } from './fixtures/fixture-clock';
import { inboxScenarioSet } from './inbox';
import { onboardingScenarioSet } from './onboarding';
import { pullRequestScenarioSet } from './pull-requests';
import type { ScenarioContext, ScenarioEntry, ScenarioSet } from './scenario';
import { sessionListScenarioSet } from './session-list';
import { settingsScenarioSet } from './settings';
import { settingsMoreScenarioSet } from './settings-more';
import { workflowsScenarioSet } from './workflows';

export const scenarioSets: ScenarioSet[] = [
  sessionListScenarioSet,
  chatScenarioSet,
  pullRequestScenarioSet,
  automationsScenarioSet,
  inboxScenarioSet,
  costsScenarioSet,
  onboardingScenarioSet,
  computersScenarioSet,
  settingsMoreScenarioSet,
  workflowsScenarioSet,
  settingsScenarioSet,
];

export const scenarioRegistry: ScenarioEntry[] = scenarioSets.flatMap(set =>
  set.areas.flatMap(area =>
    area.scenarios.map(scenario => ({
      ...scenario,
      set: set.id,
      area: area.id,
      areaTitle: area.title,
    })),
  ),
);

export const createScenarioContext = (now: number): ScenarioContext => ({
  clock: createFixtureClock(now),
});
