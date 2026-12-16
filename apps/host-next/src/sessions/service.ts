import {
  HostRequestError,
  PROVIDER_LABELS,
  modeLabel,
  type CreateSessionParams,
  type HostEvent,
  type ModelCatalog,
  type ProviderId,
  type SessionMode,
} from '@nesvo/contracts-next';
import type { ProviderAdapter } from '../providers/adapter.ts';
import type { ProviderRegistry } from '../providers/registry.ts';
import type { ApprovalStore } from './approval-store.ts';
import { validateFolder } from './folder.ts';
import type { FullAccess } from './full-access.ts';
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

const requireOffered = (
  provider: ProviderId,
  mode: SessionMode,
  offered: readonly SessionMode[],
) => {
  if (!offered.includes(mode))
    throw new HostRequestError(
      'mode_unavailable',
      `The installed ${PROVIDER_LABELS[provider]} does not offer ${modeLabel(provider, mode)}. Choose another mode.`,
    );
};

export type SendParams = {
  sessionId: string;
  text: string;
  mode?: SessionMode | undefined;
  confirmFullAccess: boolean;
};

export const createSessionService = (
  store: SessionStore,
  approvals: ApprovalStore,
  fullAccess: FullAccess,
  providers: ProviderRegistry,
  emit: (event: HostEvent) => void,
  diagnostics: (message: string) => void,
) => {
  const runner = createTurnRunner(store, approvals, emit, diagnostics);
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
  const resolveMode = async (
    adapter: ProviderAdapter,
    mode: SessionMode,
    currentGrant: string | null,
    confirm: boolean,
    offered?: readonly SessionMode[],
  ) => {
    if (mode !== 'read-only')
      requireOffered(adapter.id, mode, offered ?? (await adapter.modes()));
    return mode === 'full-access'
      ? fullAccess.grant(currentGrant, confirm)
      : null;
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
      const catalog = await adapter.catalog();
      validateModel(catalog, params.model, params.effort);
      const grant = await resolveMode(
        adapter,
        params.mode,
        null,
        params.confirmFullAccess,
        catalog.modes,
      );
      refuseWhileClosing();
      const { session, message } = store.transaction(() => {
        const created = store.insertSession({
          provider: params.provider,
          model: params.model,
          effort: params.effort,
          folder,
          title: deriveTitle(params.text),
          providerThreadId: adapter.newThreadId(),
          mode: params.mode,
          fullAccessGrant: grant,
        });
        return {
          session: created,
          message: store.appendMessage({
            sessionId: created.id,
            turnId: null,
            kind: 'operator',
            text: params.text,
            mode: params.mode,
          }),
        };
      });
      runner.emitSession(session);
      runner.emitMessage(message);
      runner.start(session, adapter, params.text);
      return { session: publicSession(store.requireSession(session.id)) };
    },
    send: async ({ sessionId, text, mode, confirmFullAccess }: SendParams) => {
      refuseWhileClosing();
      const session = requireSession(sessionId);
      const refuseIfActive = () => {
        const current = requireSession(sessionId);
        if (
          runner.isActive(sessionId) ||
          current.status === 'running' ||
          current.status === 'stopping'
        )
          throw new HostRequestError('turn_active', TURN_ACTIVE_MESSAGE);
      };
      refuseIfActive();
      const nextMode = mode ?? session.mode;
      const grant = await resolveMode(
        providers[session.provider],
        nextMode,
        session.fullAccessGrant,
        confirmFullAccess,
      );
      refuseWhileClosing();
      refuseIfActive();
      const { updated, message } = store.transaction(() => {
        store.setMode(sessionId, nextMode, grant);
        return {
          message: store.appendMessage({
            sessionId,
            turnId: null,
            kind: 'operator',
            text,
            mode: nextMode,
          }),
          updated: store.setStatus(sessionId, 'running'),
        };
      });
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
    stopFullAccessTurns: async () => {
      const running = store
        .activeSessions()
        .filter(
          session =>
            session.mode === 'full-access' &&
            !fullAccess.isGranted(session.fullAccessGrant) &&
            runner.isActive(session.id),
        );
      for (const session of running) {
        runner.emitSession(store.setStatus(session.id, 'stopping', false));
        await runner.stop(session.id, 'stop');
      }
    },
    runner,
    shutdown: async () => {
      closing = true;
      await runner.shutdown();
    },
  };
};
