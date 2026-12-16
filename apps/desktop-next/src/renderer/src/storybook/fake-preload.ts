import {
  HostRequestError,
  type ErrorCode,
  type MethodParams,
  type HostEvent,
  type Message,
  type ModelCatalog,
  type ProviderId,
  type ProviderStatus,
  type Session,
} from '@nesvo/contracts-next';
import { fn } from 'storybook/test';
import type { ConnectionState } from '../../../shared/connection.ts';
import { messageDefaults } from './fixtures/messages';
import { HEALTH, PROVIDER_STATUSES, catalogFor } from './fixtures/providers';
import { FIXTURE_NOW } from './fixtures/time';

type NesvoNextApi = Window['nesvoNext'];

export type FakeFailure = { code: ErrorCode; message: string };

type Pending = 'pending';

type FailingMethod =
  | 'sessions.create'
  | 'sessions.send'
  | 'sessions.stop'
  | 'approvals.decide'
  | 'settings.get'
  | 'settings.setFullAccess';

export type PreloadScenario = {
  connection?: ConnectionState | Pending;
  providers?: ProviderStatus[] | Pending;
  catalogs?: Partial<Record<ProviderId, ModelCatalog | FakeFailure | Pending>>;
  sessions?: Session[];
  messages?: Record<string, Message[]>;
  selectedSessionId?: string | null;
  fullAccessEnabled?: boolean;
  failures?: Partial<Record<FailingMethod, FakeFailure>>;
};

const CONNECTED: ConnectionState = { status: 'connected', health: HEALTH };

const pending = <T>() => new Promise<T>(() => undefined);

const rejection = <T>(failure: FakeFailure) =>
  Promise.reject<T>(new HostRequestError(failure.code, failure.message));

const isFailure = (value: object): value is FakeFailure =>
  'code' in value && 'message' in value;

const resolveWith = async <T>(value: T | FakeFailure | Pending): Promise<T> => {
  if (value === 'pending') return pending<T>();
  if (typeof value === 'object' && value !== null && isFailure(value))
    return rejection<T>(value);
  return value;
};

export const createFakePreload = (
  scenario: PreloadScenario = {},
): NesvoNextApi => {
  const sessions = new Map(
    (scenario.sessions ?? []).map(session => [session.id, session]),
  );
  const messages = new Map(Object.entries(scenario.messages ?? {}));
  const listeners = new Set<(event: HostEvent) => void>();
  let selectedSessionId = scenario.selectedSessionId ?? null;
  let fullAccessEnabled = scenario.fullAccessEnabled ?? false;
  const failures = scenario.failures ?? {};

  const emit = (event: HostEvent) => {
    for (const listener of listeners) listener(event);
  };
  const updateSession = (session: Session) => {
    sessions.set(session.id, session);
    emit({ type: 'session.updated', session });
    return { session };
  };
  const sessionById = (sessionId: string) => {
    const session = sessions.get(sessionId);
    if (!session)
      throw new HostRequestError('not_found', 'This session does not exist.');
    return session;
  };
  const appendOperator = (session: Session, text: string) => {
    const existing = messages.get(session.id) ?? [];
    const message: Message = {
      ...messageDefaults(existing.length),
      id: `${session.id}-sent-${existing.length + 1}`,
      sessionId: session.id,
      seq: existing.length + 1,
      kind: 'operator',
      text,
      mode: session.mode,
    };
    messages.set(session.id, [...existing, message]);
    emit({ type: 'message.updated', message });
  };
  const failOr = async <T>(method: FailingMethod, run: () => T) => {
    const failure = failures[method];
    return failure ? rejection<T>(failure) : run();
  };

  return {
    connection: {
      state: fn(async () =>
        resolveWith(scenario.connection ?? CONNECTED),
      ).mockName('connection.state'),
      retry: fn(async () =>
        resolveWith(scenario.connection ?? CONNECTED),
      ).mockName('connection.retry'),
      onChange: fn(() => () => undefined).mockName('connection.onChange'),
    },
    host: {
      health: fn(async () => HEALTH).mockName('host.health'),
    },
    providers: {
      status: fn(async () => ({
        providers: await resolveWith(scenario.providers ?? PROVIDER_STATUSES),
      })).mockName('providers.status'),
      catalog: fn(async ({ provider }: { provider: ProviderId }) =>
        resolveWith(scenario.catalogs?.[provider] ?? catalogFor(provider)),
      ).mockName('providers.catalog'),
      modes: fn(async ({ provider }: { provider: ProviderId }) => {
        const catalog = await resolveWith(
          scenario.catalogs?.[provider] ?? catalogFor(provider),
        );
        return { provider, modes: catalog.modes };
      }).mockName('providers.modes'),
    },
    sessions: {
      list: fn(async () => ({ sessions: [...sessions.values()] })).mockName(
        'sessions.list',
      ),
      create: fn(async (params: MethodParams<'sessions.create'>) =>
        failOr('sessions.create', () => {
          const session: Session = {
            id: `created-${sessions.size + 1}`,
            provider: params.provider,
            model: params.model,
            effort: params.effort,
            folder: params.folder,
            title: params.text.split('\n')[0] ?? params.text,
            status: 'running',
            mode: params.mode ?? 'read-only',
            awaitingApproval: false,
            createdAt: FIXTURE_NOW,
            lastActivityAt: FIXTURE_NOW,
          };
          sessions.set(session.id, session);
          appendOperator(session, params.text);
          return { session };
        }),
      ).mockName('sessions.create'),
      get: fn(async ({ sessionId }: { sessionId: string }) => ({
        session: sessionById(sessionId),
        messages: messages.get(sessionId) ?? [],
      })).mockName('sessions.get'),
      send: fn(async (params: MethodParams<'sessions.send'>) =>
        failOr('sessions.send', () => {
          const session = sessionById(params.sessionId);
          const mode = params.mode ?? session.mode;
          appendOperator({ ...session, mode }, params.text);
          return updateSession({
            ...session,
            mode,
            status: 'running',
            lastActivityAt: FIXTURE_NOW,
          });
        }),
      ).mockName('sessions.send'),
      stop: fn(async ({ sessionId }: { sessionId: string }) =>
        failOr('sessions.stop', () =>
          updateSession({
            ...sessionById(sessionId),
            status: 'stopped',
            awaitingApproval: false,
          }),
        ),
      ).mockName('sessions.stop'),
    },
    approvals: {
      decide: fn(async (params: MethodParams<'approvals.decide'>) =>
        failOr('approvals.decide', () => {
          const list = messages.get(params.sessionId) ?? [];
          const index = list.findIndex(
            entry => entry.approval?.id === params.approvalId,
          );
          const message = list[index];
          if (!message?.approval)
            throw new HostRequestError(
              'approval_mismatch',
              'This approval request does not belong to this session.',
            );
          const approval = {
            ...message.approval,
            status:
              params.decision === 'allow'
                ? ('allowed' as const)
                : ('declined' as const),
            decidedAt: FIXTURE_NOW,
          };
          const updated = { ...message, approval };
          messages.set(params.sessionId, list.with(index, updated));
          emit({ type: 'message.updated', message: updated });
          return { approval };
        }),
      ).mockName('approvals.decide'),
    },
    settings: {
      get: fn(async () =>
        failOr('settings.get', () => ({ fullAccessEnabled })),
      ).mockName('settings.get'),
      setFullAccess: fn(async ({ enabled }: { enabled: boolean }) =>
        failOr('settings.setFullAccess', () => {
          fullAccessEnabled = enabled;
          return { fullAccessEnabled };
        }),
      ).mockName('settings.setFullAccess'),
    },
    view: {
      get: fn(async () => ({ selectedSessionId })).mockName('view.get'),
      select: fn(async ({ sessionId }: { sessionId: string | null }) => {
        selectedSessionId = sessionId;
        return { selectedSessionId };
      }).mockName('view.select'),
    },
    links: {
      open: fn(async () => undefined).mockName('links.open'),
    },
    events: {
      subscribe: fn((listener: (event: HostEvent) => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      }).mockName('events.subscribe'),
    },
  };
};

export const installFakePreload = (scenario?: PreloadScenario) => {
  window.nesvoNext = createFakePreload(scenario);
};

export const withScenario = (nesvo: PreloadScenario) => ({ nesvo });
