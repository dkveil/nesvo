import type { Scenario, ScenarioPlay } from '../scenario';

export const scenario = (
  number: string,
  name: string,
  render: Scenario['render'],
  play?: ScenarioPlay,
  width: Scenario['width'] = 'wide',
): Scenario => ({
  id: `PR-${number}`,
  name,
  width,
  render,
  play,
});

export const letter = (index: number) => String.fromCharCode(97 + index);
