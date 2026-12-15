import type { HostEvent, Message } from '@nesvo/contracts-next';
import type {
  ProviderAdapter,
  RunningTurn,
  TurnOutcome,
} from '../providers/adapter.ts';
import { errorText } from '../providers/redact.ts';
import {
  publicSession,
  type SessionRecord,
  type SessionStore,
} from './store.ts';

export const HOST_SHUTDOWN_NOTICE =
  'The host stopped before this turn finished. Nothing was replayed. Send a message to continue in the same provider thread.';
export const STOPPED_NOTICE = 'Stopped. Send a message to continue.';

export type ActiveTurn = {
  turnId: string;
  sessionId: string;
  running: RunningTurn | null;
  reason: 'stop' | 'shutdown' | null;
  settled: Promise<void>;
};

export const createTurnRunner = (
  store: SessionStore,
  emit: (event: HostEvent) => void,
  diagnostics: (message: string) => void,
) => {
  const active = new Map<string, ActiveTurn>();
  const emitSession = (session: SessionRecord) =>
    emit({ type: 'session.updated', session: publicSession(session) });
  const emitMessage = (message: Message) =>
    emit({ type: 'message.updated', message });

  const closeOpenMessages = (turnId: string) => {
    for (const message of store.openMessages(turnId))
      emitMessage(
        store.updateMessage(message.id, {
          streaming: false,
          ...(message.toolStatus === 'running'
            ? { toolStatus: 'failed' as const }
            : {}),
        }),
      );
  };

  const settle = (turn: ActiveTurn, outcome: TurnOutcome) => {
    if (active.get(turn.sessionId) !== turn) return;
    const final: TurnOutcome =
      turn.reason === 'shutdown'
        ? { status: 'interrupted', cause: HOST_SHUTDOWN_NOTICE }
        : outcome;
    closeOpenMessages(turn.turnId);
    if (final.status === 'stopped')
      emitMessage(
        store.appendMessage({
          sessionId: turn.sessionId,
          turnId: turn.turnId,
          kind: 'notice',
          text: STOPPED_NOTICE,
        }),
      );
    if (final.status === 'failed' || final.status === 'interrupted')
      emitMessage(
        store.appendMessage({
          sessionId: turn.sessionId,
          turnId: turn.turnId,
          kind: turn.reason === 'shutdown' ? 'notice' : 'error',
          text: final.cause,
        }),
      );
    store.finishTurn(turn.turnId, final.status);
    active.delete(turn.sessionId);
    emitSession(store.setStatus(turn.sessionId, final.status));
  };

  const start = (
    session: SessionRecord,
    adapter: ProviderAdapter,
    prompt: string,
  ) => {
    const turnId = store.insertTurn(session.id);
    const segments = new Map<string, string>();
    const tools = new Map<string, string>();
    let resolveSettled: () => void = () => {};
    const turn: ActiveTurn = {
      turnId,
      sessionId: session.id,
      running: null,
      reason: null,
      settled: new Promise(resolve => {
        resolveSettled = resolve;
      }),
    };
    active.set(session.id, turn);
    const onEvent = (
      event: Parameters<Parameters<ProviderAdapter['startTurn']>[1]>[0],
    ) => {
      if (active.get(session.id) !== turn) return;
      if (event.type === 'thread') {
        const current = store.requireSession(session.id);
        if (
          current.providerThreadId !== event.threadId ||
          !current.providerInitialized
        )
          store.setThread(session.id, event.threadId);
      } else if (event.type === 'text') {
        const existing = segments.get(event.segment);
        if (existing)
          emitMessage(store.updateMessage(existing, { text: event.text }));
        else {
          const message = store.appendMessage({
            sessionId: session.id,
            turnId,
            kind: 'agent',
            text: event.text,
            streaming: true,
          });
          segments.set(event.segment, message.id);
          emitMessage(message);
        }
      } else {
        const existing = tools.get(event.id);
        if (existing) {
          const current = store.getMessage(existing);
          emitMessage(
            store.updateMessage(existing, {
              toolStatus: event.status,
              ...(event.summary && !current.text
                ? { text: event.summary }
                : {}),
            }),
          );
        } else {
          const message = store.appendMessage({
            sessionId: session.id,
            turnId,
            kind: 'tool',
            text: event.summary,
            toolName: event.name || 'Tool',
            toolStatus: event.status,
          });
          tools.set(event.id, message.id);
          emitMessage(message);
        }
      }
    };
    try {
      turn.running = adapter.startTurn(
        {
          folder: session.folder,
          model: session.model,
          effort: session.effort,
          prompt,
          threadId: session.providerThreadId,
          resume: session.providerInitialized,
        },
        onEvent,
      );
    } catch (error) {
      settle(turn, { status: 'failed', cause: errorText(error) });
      resolveSettled();
      return turn;
    }
    void turn.running.done
      .catch((error: unknown): TurnOutcome => ({
        status: 'failed',
        cause: errorText(error),
      }))
      .then(outcome => settle(turn, outcome))
      .catch(error =>
        diagnostics(`Could not record a turn outcome: ${errorText(error)}`),
      )
      .finally(resolveSettled);
    return turn;
  };

  const stop = async (sessionId: string, reason: 'stop' | 'shutdown') => {
    const turn = active.get(sessionId);
    if (!turn) return;
    turn.reason ??= reason;
    await turn.running?.stop();
    await turn.settled;
  };

  const recover = () => {
    for (const turn of store.unfinishedTurns()) {
      closeOpenMessages(turn.id);
      store.appendMessage({
        sessionId: turn.sessionId,
        turnId: turn.id,
        kind: 'notice',
        text: HOST_SHUTDOWN_NOTICE,
      });
      store.finishTurn(turn.id, 'interrupted');
    }
    for (const session of store.activeSessions())
      store.setStatus(session.id, 'interrupted', false);
  };

  return {
    start,
    stop,
    recover,
    isActive: (sessionId: string) => active.has(sessionId),
    shutdown: async () => {
      await Promise.all(
        [...active.keys()].map(sessionId => stop(sessionId, 'shutdown')),
      );
    },
    emitSession,
    emitMessage,
  };
};
