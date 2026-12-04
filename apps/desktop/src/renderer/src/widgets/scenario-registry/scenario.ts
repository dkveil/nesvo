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
  viewport?: 'narrow';
  play?: ScenarioPlay;
};

export type Scenario = ScenarioBase & {
  render: (context: ScenarioContext) => ReactNode;
};

export type ScenarioArea = {
  id: string;
  title: string;
  scenarios: Scenario[];
};

export type ScenarioSetId =
  | 'sessions'
  | 'chat'
  | 'pull-requests'
  | 'automations'
  | 'costs'
  | 'inbox'
  | 'onboarding'
  | 'computers'
  | 'settings-more'
  | 'workflows'
  | 'settings';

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
