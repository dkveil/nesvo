import { useEffect, useRef, useState } from 'react';
import {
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
import { errorMessage } from '@/features/workspace/use-workspace';
import { cn } from '@/shared/lib/cn';
import { LabeledSeparator } from '@/shared/ui/separator';
import { StatusMessage } from '@/shared/ui/status-message';
import { Composer } from './composer';
import { MessageRow } from './message-row';
import { SessionHeader } from './session-header';

export type SendOptions = { mode: SessionMode; confirmFullAccess: boolean };

const COMPOSER_COLUMN = { maxWidth: 'var(--conversation-max-width)' };
const FEED_COLUMN = {
  maxWidth: 'calc(var(--conversation-max-width) + 2.5rem)',
};

const isActivity = (message: Message) =>
  message.kind === 'tool' || message.kind === 'approval';

const gapBefore = (previous: Message | undefined, current: Message) =>
  previous &&
  current.kind !== 'operator' &&
  previous.kind !== 'operator' &&
  (isActivity(previous) || isActivity(current))
    ? 'mt-2'
    : 'mt-6';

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
      <SessionHeader session={session} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full px-5 py-6" style={FEED_COLUMN}>
          {messages.map((message, index) => {
            const changed = changes.get(message.id);
            return (
              <div
                key={message.id}
                className={cn(
                  index > 0 &&
                    (changed
                      ? 'mt-6'
                      : gapBefore(messages[index - 1], message)),
                )}
              >
                {changed ? (
                  <LabeledSeparator
                    aria-label="Mode change"
                    label={`Mode: ${modeLabel(session.provider, changed)}`}
                    className="mb-6"
                  />
                ) : null}
                <MessageRow message={message} onDecide={onDecide} />
              </div>
            );
          })}
          <div ref={end} />
        </div>
      </div>
      <div className="shrink-0 px-5 pt-1.5 pb-3">
        <div className="mx-auto w-full" style={COMPOSER_COLUMN}>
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
            <StatusMessage tone="error" className="mt-2 px-3">
              {error}
            </StatusMessage>
          ) : null}
        </div>
      </div>
    </section>
  );
}
