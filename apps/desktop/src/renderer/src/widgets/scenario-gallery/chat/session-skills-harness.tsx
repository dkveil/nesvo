import SessionSkills from '@/widgets/session-skills';
import type { ScenarioContext } from '../scenario';
import { stubApi } from '../fixtures/stub-api';
import { chatFactory, completedConversation } from './chat-sessions';

type SessionSkillsHarnessProps = {
  context: ScenarioContext;
  state: 'loading' | 'error';
};

export const SessionSkillsHarness = ({
  context,
  state,
}: SessionSkillsHarnessProps) => (
  <SessionSkills
    session={completedConversation(chatFactory(context, 724))}
    api={stubApi({}, state === 'loading' ? 'pending' : 'reject')}
    onClose={() => undefined}
  />
);
