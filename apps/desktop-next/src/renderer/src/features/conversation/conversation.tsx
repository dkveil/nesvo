import { Fragment, useEffect, useRef, useState } from 'react';
import {
  PROVIDER_LABELS,
  modeLabel,
  type Approval,
  type ApprovalDecision,
  type Message,
  type Session,
  type SessionMode,
} from '@nesvo/contracts-next';
import { ModeControls, ModeNotices } from '@/features/modes/mode-controls';
import { useModeSelection } from '@/features/modes/use-mode-selection';
import { useOfferedModes } from '@/features/modes/use-offered-modes';
import { STATUS_LABELS } from '@/features/session-list/status-labels';
import { errorMessage } from '@/features/workspace/use-workspace';
import { Composer } from './composer';
import { MessageRow } from './message-row';

export type SendOptions = { mode: SessionMode; confirmFullAccess: boolean };

const modeChanges = (messages: Message[]) => {
  const changes = new Map<string, SessionMode>();
  let previous: SessionMode | null = null;
  for (const message of messages) {
    if (message.kind !== 'operator' || !message.mode) continue;
    if (previous && message.mode !== previous)
      changes.set(message.id, message.mode);
    previous = message.mode;
  }
  return changes;
};

export function Conversation({
  session,
  messages,
  onSend,
  onStop,
  onDecide,
}: {
  session: Session;
  messages: Message[];
  onSend: (text: string, options: SendOptions) => Promise<unknown>;
  onStop: () => Promise<unknown>;
  onDecide: (
    approval: Approval,
    decision: ApprovalDecision,
  ) => Promise<unknown>;
}) {
  const offered = useOfferedModes(session.provider);
  const selection = useModeSelection({
    initial: session.mode,
    offered,
    isFullAccessGranted: session.mode === 'full-access',
  });
  const changes = modeChanges(messages);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const active = session.status === 'running' || session.status === 'stopping';

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const send = async () => {
    setError(null);
    try {
      await onSend(draft, {
        mode: selection.mode,
        confirmFullAccess: selection.confirmFullAccess,
      });
      selection.sent();
      setDraft('');
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };
  const stop = async () => {
    setError(null);
    try {
      await onStop();
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  return (
    <section aria-label="Conversation" className="flex h-full min-w-0 flex-col">
      <header className="flex items-center justify-between gap-3 border-b px-5 py-3">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold">{session.title}</h1>
          <p className="truncate text-xs text-muted-foreground">
            {PROVIDER_LABELS[session.provider]}, {session.model}
            {session.effort ? `, ${session.effort} effort` : ''},{' '}
            {session.folder}
          </p>
        </div>
        <span
          role="status"
          aria-label="Session status"
          data-status={session.status}
          className="text-xs text-muted-foreground"
        >
          {session.awaitingApproval
            ? 'Needs you'
            : STATUS_LABELS[session.status]}
        </span>
      </header>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-4 px-5 py-6">
          {messages.map(message => {
            const changed = changes.get(message.id);
            return (
              <Fragment key={message.id}>
                {changed ? (
                  <div
                    role="separator"
                    aria-label="Mode change"
                    className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border"
                  >
                    Mode: {modeLabel(session.provider, changed)}
                  </div>
                ) : null}
                <MessageRow message={message} onDecide={onDecide} />
              </Fragment>
            );
          })}
          <div ref={end} />
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl px-5 pb-5">
        <ModeNotices selection={selection} />
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={() => void send()}
          canSend={Boolean(draft.trim())}
          onStop={active ? () => void stop() : null}
          onCycleMode={selection.cycle}
          toolbar={
            <ModeControls provider={session.provider} selection={selection} />
          }
        />
        {error ? (
          <p role="alert" className="mt-2 text-sm text-error-foreground">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
