import type { ComponentProps } from 'react';
import type {
  RenderedScenario,
  ScenarioContext,
  ScenarioPlay,
} from '../scenario';
import type { SessionFactory } from '../fixtures/sessions';
import { ConversationHarness } from './conversation-harness';
import { chatFactory } from './chat-sessions';

type HarnessProps = Omit<ComponentProps<typeof ConversationHarness>, 'context'>;

type ConversationScenarioOptions = {
  height?: number;
  play?: ScenarioPlay;
  width?: RenderedScenario['width'];
};

export const conversationScenario = (
  id: string,
  name: string,
  namespace: number,
  build: (factory: SessionFactory, context: ScenarioContext) => HarnessProps,
  { height, play, width = 'chat' }: ConversationScenarioOptions = {},
): RenderedScenario => ({
  id,
  name,
  width,
  height,
  play,
  render: context => (
    <ConversationHarness
      context={context}
      {...build(chatFactory(context, namespace), context)}
    />
  ),
});
