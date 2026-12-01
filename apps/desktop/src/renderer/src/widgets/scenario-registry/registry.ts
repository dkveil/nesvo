import { automationsScenarioSet } from './automations';
import { chatScenarioSet } from './chat';
import { costsScenarioSet } from './costs';
import { createFixtureClock } from './fixtures/fixture-clock';
import { inboxScenarioSet } from './inbox';
import { pullRequestScenarioSet } from './pull-requests';
import type { ScenarioContext, ScenarioEntry, ScenarioSet } from './scenario';
import { sessionListScenarioSet } from './session-list';

export const scenarioSets: ScenarioSet[] = [
  sessionListScenarioSet,
  chatScenarioSet,
  pullRequestScenarioSet,
  automationsScenarioSet,
  inboxScenarioSet,
  costsScenarioSet,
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
