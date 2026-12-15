import {
  HostRequestError,
  type CreateSessionParams,
  type HostEvent,
  type ModelCatalog,
} from '@nesvo/contracts-next';
import type { ProviderRegistry } from '../providers/registry.ts';
import { validateFolder } from './folder.ts';
import { publicSession, type SessionStore } from './store.ts';
import { deriveTitle } from './title.ts';
import { createTurnRunner } from './turn-runner.ts';

export const TURN_ACTIVE_MESSAGE =
  'This session is still working on the previous message. Wait for it to finish or use Stop.';

const validateModel = (
  catalog: ModelCatalog,
  model: string,
  effort: string | null,
) => {
  const option = catalog.models.find(entry => entry.id === model);
  if (!option)
    throw new HostRequestError(
      'invalid_model',
      `The model ${model} is not offered by this provider.`,
    );
  if (effort !== null && !option.efforts.some(entry => entry.id === effort))
    throw new HostRequestError(
      'invalid_model',
      `The model ${option.label} does not offer the effort ${effort}.`,
    );
};

export const createSessionService = (
  store: SessionStore,
  providers: ProviderRegistry,
  emit: (event: HostEvent) => void,
  diagnostics: (message: string) => void,
) => {
  const runner = createTurnRunner(store, emit, diagnostics);
  let closing = false;
  runner.recover();

  const requireSession = (sessionId: string) => {
    const session = store.getSession(sessionId);
    if (!session)
      throw new HostRequestError(
        'not_found',
        'Session not found. Refresh the list.',
      );
    return session;
  };
  const refuseWhileClosing = () => {
    if (closing)
      throw new HostRequestError(
        'host_unavailable',
        'The host is shutting down.',
      );
  };

  return {
    list: () => store.listSessions().map(publicSession),
    get: (sessionId: string) => ({
      session: publicSession(requireSession(sessionId)),
      messages: store.listMessages(sessionId),
    }),
    create: async (params: CreateSessionParams) => {
      refuseWhileClosing();
      const folder = validateFolder(params.folder);
      const adapter = providers[params.provider];
      validateModel(await adapter.catalog(), params.model, params.effort);
      refuseWhileClosing();
      const { session, message } = store.transaction(() => {
        const created = store.insertSession({
          provider: params.provider,
          model: params.model,
          effort: params.effort,
          folder,
          title: deriveTitle(params.text),
          providerThreadId: adapter.newThreadId(),
        });
        return {
          session: created,
          message: store.appendMessage({
            sessionId: created.id,
            turnId: null,
            kind: 'operator',
            text: params.text,
          }),
        };
      });
      runner.emitSession(session);
      runner.emitMessage(message);
      runner.start(session, adapter, params.text);
      return { session: publicSession(store.requireSession(session.id)) };
    },
    send: async (sessionId: string, text: string) => {
      refuseWhileClosing();
      const session = requireSession(sessionId);
      if (
        runner.isActive(sessionId) ||
        session.status === 'running' ||
        session.status === 'stopping'
      )
        throw new HostRequestError('turn_active', TURN_ACTIVE_MESSAGE);
      const { updated, message } = store.transaction(() => ({
        message: store.appendMessage({
          sessionId,
          turnId: null,
          kind: 'operator',
          text,
        }),
        updated: store.setStatus(sessionId, 'running'),
      }));
      runner.emitMessage(message);
      runner.emitSession(updated);
      runner.start(updated, providers[updated.provider], text);
      return { session: publicSession(store.requireSession(sessionId)) };
    },
    stop: async (sessionId: string) => {
      requireSession(sessionId);
      if (!runner.isActive(sessionId))
        throw new HostRequestError(
          'no_active_turn',
          'This session has no turn to stop.',
        );
      runner.emitSession(store.setStatus(sessionId, 'stopping', false));
      await runner.stop(sessionId, 'stop');
      return { session: publicSession(requireSession(sessionId)) };
    },
    getView: () => {
      const selected = store.getView();
      return {
        selectedSessionId:
          selected && store.getSession(selected) ? selected : null,
      };
    },
    select: (sessionId: string | null) => {
      if (sessionId !== null) requireSession(sessionId);
      store.setView(sessionId);
      return { selectedSessionId: sessionId };
    },
    shutdown: async () => {
      closing = true;
      await runner.shutdown();
    },
  };
};
