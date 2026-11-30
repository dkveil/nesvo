import { useEffect, useState } from 'react';
import {
  addCodeComment,
  clearCodeComments,
} from '@/features/code-comments/store';
import { entityKey } from '@/shared/lib/host-key';
import type { ScenarioContext } from '../scenario';
import { chatFactory, completedConversation } from './chat-sessions';
import { ConversationHarness } from './conversation-harness';

const comment = {
  id: '5ce09998-0000-4000-8000-000000000001',
  path: 'src/login/login-form.tsx',
  side: 'new' as const,
  startLine: 41,
  endLine: 42,
  body: 'Use the shared Field component here.',
  snippet: '<p id="email-error" hidden={!touched || valid}>',
};

export const CodeCommentHarness = ({
  context,
}: {
  context: ScenarioContext;
}) => {
  const [session] = useState(() =>
    completedConversation(chatFactory(context, 1008)),
  );
  useEffect(() => {
    const key = entityKey(session);
    addCodeComment(key, comment);
    return () => clearCodeComments(key, [comment]);
  }, [session]);
  return <ConversationHarness context={context} session={session} />;
};
