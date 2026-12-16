import { useState } from 'react';
import { Conversation } from '@/features/conversation/conversation';
import { NewSession } from '@/features/new-session/new-session';
import { SessionList } from '@/features/session-list/session-list';
import { useWorkspace } from './use-workspace';

export function WorkspaceView() {
  const workspace = useWorkspace();
  const [drafting, setDrafting] = useState(false);
  const showDraft = drafting || !workspace.selected;
  return (
    <div className="flex h-full">
      <SessionList
        sessions={workspace.sessions}
        selectedId={showDraft ? null : workspace.selectedId}
        onSelect={sessionId => {
          setDrafting(false);
          void workspace.select(sessionId);
        }}
        onNew={() => setDrafting(true)}
      />
      <main className="min-w-0 flex-1">
        {!workspace.loaded ? null : showDraft || !workspace.selected ? (
          <NewSession
            onCreate={async params => {
              await workspace.create(params);
              setDrafting(false);
            }}
          />
        ) : (
          <Conversation
            key={workspace.selected.id}
            session={workspace.selected}
            messages={workspace.messages}
            onSend={(text, options) =>
              workspace.send(workspace.selected?.id ?? '', text, options)
            }
            onDecide={(approval, decision) =>
              workspace.decide(workspace.selected?.id ?? '', approval, decision)
            }
            onStop={() => workspace.stop(workspace.selected?.id ?? '')}
          />
        )}
      </main>
    </div>
  );
}
