import type { StoryObj } from '@storybook/react-vite';
import { StatusMessage } from '@/shared/ui/status-message';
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

const scenarios = new Map(scenarioRegistry.map(entry => [entry.id, entry]));
const now = Date.parse('2026-11-30T15:00:00.000Z');
const sourceLocation = /[\w./-]+\.tsx?:\d+/;

export const scenarioStory = (id: string): StoryObj => {
  const entry = scenarios.get(id);
  if (!entry) throw new Error(`Unknown scenario: ${id}`);
  const { play, width, height } = entry;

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
        {'blocked' in entry ? (
          <StatusMessage tone="warning" variant="notice" layout="padded">
            Blocked: {entry.blocked.match(sourceLocation)?.[0] ?? entry.blocked}
          </StatusMessage>
        ) : (
          entry.render(createScenarioContext(now))
        )}
      </div>
    ),
    play: play && (({ canvasElement }) => play(canvasElement)),
  };
};
