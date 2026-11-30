import { desktopSessionSchema } from '@nesvo/contracts';
import type { Session } from '@/entities/session';
import { fixtureId } from './fixture-id';
import type { FixtureClock } from './fixture-clock';

export type SessionMessage = Session['messages'][number];

type MessageOverrides = Partial<SessionMessage>;
type SessionOverrides = Partial<Session>;

const EMPTY_USAGE_TOTALS: Session['usageTotals'] = {
  turns: 0,
  reportedTurns: 0,
  inputTokens: 0,
  outputTokens: 0,
  last: null,
  costUsd: null,
  costTurns: 0,
};

export const PROJECT_DIRECTORY = 'C:/Users/dev/projects/atlas-web';
export const SECOND_PROJECT_DIRECTORY = 'C:/Users/dev/projects/billing-service';
export const REMOTE_PROJECT_DIRECTORY = '/home/nesvo/projects/atlas-api';

export type SessionFactory = {
  clock: FixtureClock;
  id: () => string;
  runId: () => string;
  message: (overrides?: MessageOverrides) => SessionMessage;
  operator: (body: string, overrides?: MessageOverrides) => SessionMessage;
  agent: (body: string, overrides?: MessageOverrides) => SessionMessage;
  exchange: (
    prompt: string,
    reply: string,
    overrides?: { runId?: string; minutesAgo?: number },
  ) => SessionMessage[];
  session: (overrides?: SessionOverrides) => Session;
};

export const createSessionFactory = (
  clock: FixtureClock,
  namespace: number,
): SessionFactory => {
  let sequence = 0;
  let minuteOffset = 600;
  const id = () => fixtureId(namespace, ++sequence);
  const nextTime = () => clock.minutesAgo((minuteOffset -= 1));
  const message = (overrides: MessageOverrides = {}): SessionMessage => {
    const createdAt = overrides.createdAt ?? nextTime();
    return {
      id: id(),
      runId: fixtureId(namespace + 5000, sequence),
      author: 'agent',
      body: '',
      state: 'completed',
      createdAt,
      completedAt: createdAt,
      usage: null,
      origin: null,
      model: null,
      effort: null,
      mode: null,
      mcp: null,
      ...overrides,
    };
  };
  const exchange: SessionFactory['exchange'] = (prompt, reply, options) => {
    const runId = options?.runId ?? id();
    const at = options?.minutesAgo;
    return [
      message({
        author: 'operator',
        body: prompt,
        runId,
        ...(at == null ? {} : { createdAt: clock.minutesAgo(at) }),
      }),
      message({
        author: 'agent',
        body: reply,
        runId,
        ...(at == null ? {} : { createdAt: clock.minutesAgo(at - 1) }),
      }),
    ];
  };
  const session = (overrides: SessionOverrides = {}): Session => {
    const messages = overrides.messages ?? [];
    const lastRunId = messages.at(-1)?.runId ?? null;
    return desktopSessionSchema.parse({
      id: id(),
      hostId: 'local',
      provider: 'Codex',
      providerSessionId: 'thread-fixture',
      providerInitialized: true,
      title: 'Fix login form validation',
      model: 'gpt-5.5',
      actualModel: null,
      role: 'standalone',
      directory: PROJECT_DIRECTORY,
      status: 'completed',
      error: null,
      activity: null,
      runId: lastRunId,
      revision: 1,
      createdAt: clock.hoursAgo(5),
      updatedAt: clock.minutesAgo(12),
      messageCount: messages.length,
      usageTotals: EMPTY_USAGE_TOTALS,
      ...overrides,
      messages,
    });
  };
  return {
    clock,
    id,
    runId: id,
    message,
    operator: (body, overrides) =>
      message({ author: 'operator', body, ...overrides }),
    agent: (body, overrides) =>
      message({ author: 'agent', body, ...overrides }),
    exchange,
    session,
  };
};
