import { useEffect, useRef, useState } from 'react';
import {
  PROVIDER_LABELS,
  type Message,
  type Session,
} from '@nesvo/contracts-next';
import { STATUS_LABELS } from '@/features/session-list/status-labels';
import { errorMessage } from '@/features/workspace/use-workspace';
import { Composer } from './composer';
import { MessageRow } from './message-row';

export function Conversation({
  session,
  messages,
  onSend,
  onStop,
}: {
  session: Session;
  messages: Message[];
  onSend: (text: string) => Promise<unknown>;
  onStop: () => Promise<unknown>;
}) {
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
      await onSend(draft);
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
          {STATUS_LABELS[session.status]}
        </span>
      </header>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-4 px-5 py-6">
          {messages.map(message => (
            <MessageRow key={message.id} message={message} />
          ))}
          <div ref={end} />
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl px-5 pb-5">
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={() => void send()}
          canSend={Boolean(draft.trim())}
          onStop={active ? () => void stop() : null}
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
