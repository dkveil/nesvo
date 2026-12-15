import type { createSessionService } from '../sessions/service.ts';
import type { DomainRouter } from './router.ts';

type SessionService = ReturnType<typeof createSessionService>;

export const sessionRouter = (sessions: SessionService): DomainRouter => ({
  domain: 'sessions',
  handlers: {
    'sessions.list': async () => ({ sessions: sessions.list() }),
    'sessions.get': async ({ sessionId }) => sessions.get(sessionId),
    'sessions.create': async params => sessions.create(params),
    'sessions.send': async ({ sessionId, text }) =>
      sessions.send(sessionId, text),
    'sessions.stop': async ({ sessionId }) => sessions.stop(sessionId),
  },
});

export const viewRouter = (sessions: SessionService): DomainRouter => ({
  domain: 'view',
  handlers: {
    'view.get': async () => sessions.getView(),
    'view.select': async ({ sessionId }) => sessions.select(sessionId),
  },
});
