import type { ReactNode } from 'react';
import type { FixtureClock } from './fixtures/fixture-clock';

export type ScenarioContext = {
  clock: FixtureClock;
};

export type ScenarioWidth = 'sidebar' | 'rail' | 'chat' | 'panel' | 'wide';

export type ScenarioPlay = (root: HTMLElement) => void | Promise<void>;

type ScenarioBase = {
  id: string;
  name: string;
  width?: ScenarioWidth;
  height?: number;
  overlay?: boolean;
  play?: ScenarioPlay;
};

export type RenderedScenario = ScenarioBase & {
  render: (context: ScenarioContext) => ReactNode;
};

export type BlockedScenario = ScenarioBase & {
  blocked: string;
};

export type Scenario = RenderedScenario | BlockedScenario;

export type ScenarioArea = {
  id: string;
  title: string;
  scenarios: Scenario[];
};

export type ScenarioSetId = 'sessions' | 'chat';

export type ScenarioSet = {
  id: ScenarioSetId;
  label: string;
  areas: ScenarioArea[];
};

export type ScenarioEntry = Scenario & {
  set: ScenarioSetId;
  area: string;
  areaTitle: string;
};

export const isBlockedScenario = (
  scenario: Scenario,
): scenario is BlockedScenario => 'blocked' in scenario;

export const blocked = (
  id: string,
  name: string,
  reason: string,
): BlockedScenario => ({ id, name, blocked: reason });
