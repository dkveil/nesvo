import { conversationActions } from '@/features/conversation-context/conversation-actions';
import { RowActionsMenu } from '@/widgets/session-sidebar/row-actions-menu';
import type { ScenarioContext } from '../scenario';
import { ScenarioPadding } from '../scenario-padding';
import { chatFactory, completedConversation } from './chat-sessions';

type ConversationActionsMenuProps = {
  context: ScenarioContext;
  busy?: boolean;
};

const noop = () => undefined;

export const ConversationActionsMenu = ({
  context,
  busy = false,
}: ConversationActionsMenuProps) => {
  const session = completedConversation(chatFactory(context, 1301), {
    provider: 'Claude Code',
    model: 'sonnet',
    status: 'failed',
    error: 'Claude Code exited with code 1.',
  });
  const actions = conversationActions({
    session,
    canCompact: true,
    canRestart: true,
    canResume: true,
    busy,
    onResume: noop,
    onCompact: noop,
    onCompactWithInstructions: noop,
    onRestart: noop,
  });
  return (
    <ScenarioPadding>
      <RowActionsMenu
        headerSize={24}
        label="Session actions"
        actions={actions.map(action => ({
          label: action.label,
          icon: action.icon,
          disabled: action.disabled,
          onSelect: action.run,
        }))}
      />
    </ScenarioPadding>
  );
};
