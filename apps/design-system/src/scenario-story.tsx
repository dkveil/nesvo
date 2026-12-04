import type { StoryObj } from '@storybook/react-vite';
import {
  createScenarioContext,
  scenarioRegistry,
} from '@/widgets/scenario-registry/registry';
import type { ScenarioWidth } from '@/widgets/scenario-registry/scenario';

const scenarioWidths = {
  rail: 44,
  sidebar: 288,
  panel: 480,
  chat: 768,
  wide: 1120,
} satisfies Record<ScenarioWidth, number>;

const narrowViewport = 'mobile2';

const scenarios = new Map(scenarioRegistry.map(entry => [entry.id, entry]));
const now = Date.parse('2026-11-30T15:00:00.000Z');

export const scenarioStory = (id: string): StoryObj => {
  const entry = scenarios.get(id);
  if (!entry) throw new Error(`Unknown scenario: ${id}`);
  const { play, width, height, viewport } = entry;

  return {
    render: () => (
      <div
        className="mx-auto flex min-h-0 max-w-full flex-col"
        data-scenario-id={id}
        style={{
          width: width && scenarioWidths[width],
          height: height ?? '100dvh',
        }}
      >
        {entry.render(createScenarioContext(now))}
      </div>
    ),
    play: play && (({ canvasElement }) => play(canvasElement)),
    ...(viewport && {
      globals: { viewport: { value: narrowViewport, isRotated: false } },
    }),
  };
};
