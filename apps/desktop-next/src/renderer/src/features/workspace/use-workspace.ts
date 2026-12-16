import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  Approval,
  ApprovalDecision,
  CreateSessionParams,
  HostEvent,
  Message,
  Session,
  SessionMode,
} from '@nesvo/contracts-next';

const byActivity = (sessions: Session[]) =>
  [...sessions].sort((left, right) =>
    right.lastActivityAt.localeCompare(left.lastActivityAt),
  );

const upsertMessage = (messages: Message[], message: Message) => {
  const index = messages.findIndex(entry => entry.id === message.id);
  const next =
    index === -1 ? [...messages, message] : messages.with(index, message);
  return next.sort((left, right) => left.seq - right.seq);
};

export const errorMessage = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).replace(
    /^Error invoking remote method '[^']+': (Error: )?/,
    '',
  );

export type Workspace = ReturnType<typeof useWorkspace>;

export const useWorkspace = () => {
  const api = window.nesvoNext;
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loaded, setLoaded] = useState(false);
  const selectedRef = useRef<string | null>(null);

  const load = useCallback(
    async (sessionId: string | null) => {
      selectedRef.current = sessionId;
      setSelectedId(sessionId);
      if (!sessionId) return setMessages([]);
      const result = await api.sessions.get({ sessionId });
      if (selectedRef.current === sessionId) setMessages(result.messages);
    },
    [api],
  );

  const select = useCallback(
    async (sessionId: string | null) => {
      await load(sessionId);
      await api.view.select({ sessionId });
    },
    [api, load],
  );

  useEffect(() => {
    const receive = (event: HostEvent) => {
      if (event.type === 'session.updated')
        setSessions(current =>
          byActivity([
            event.session,
            ...current.filter(entry => entry.id !== event.session.id),
          ]),
        );
      else if (event.message.sessionId === selectedRef.current)
        setMessages(current => upsertMessage(current, event.message));
    };
    const unsubscribe = api.events.subscribe(receive);
    void (async () => {
      const [{ sessions: listed }, view] = await Promise.all([
        api.sessions.list({}),
        api.view.get({}),
      ]);
      setSessions(byActivity(listed));
      await load(view.selectedSessionId);
      setLoaded(true);
    })();
    return unsubscribe;
  }, [api, load]);

  const create = useCallback(
    async (params: CreateSessionParams) => {
      const { session } = await api.sessions.create(params);
      setSessions(current =>
        byActivity([
          session,
          ...current.filter(entry => entry.id !== session.id),
        ]),
      );
      await select(session.id);
      return session;
    },
    [api, select],
  );

  return {
    loaded,
    sessions,
    selected: sessions.find(session => session.id === selectedId) ?? null,
    selectedId,
    messages,
    select,
    create,
    send: (
      sessionId: string,
      text: string,
      options: { mode: SessionMode; confirmFullAccess: boolean },
    ) => api.sessions.send({ sessionId, text, ...options }),
    decide: (
      sessionId: string,
      approval: Approval,
      decision: ApprovalDecision,
    ) =>
      api.approvals.decide({
        sessionId,
        turnId: approval.turnId,
        approvalId: approval.id,
        decision,
      }),
    stop: (sessionId: string) => api.sessions.stop({ sessionId }),
  };
};
