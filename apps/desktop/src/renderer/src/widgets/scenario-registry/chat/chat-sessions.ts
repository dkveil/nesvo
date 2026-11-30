import type { Session } from '@/entities/session';
import type { ScenarioContext } from '../scenario';
import { typicalActivities } from '../fixtures/activities';
import {
  createSessionFactory,
  type SessionFactory,
  type SessionMessage,
} from '../fixtures/sessions';

export const chatFactory = ({ clock }: ScenarioContext, namespace: number) =>
  createSessionFactory(clock, namespace);

export const LOGIN_PROMPT =
  'The email error on the login form never shows. Find out why and fix it.';

export const LOGIN_REPLY =
  'The error paragraph is rendered with `hidden`, so it never appears. I now track whether the field was touched and show the message after blur.\n\nI also added a test that checks the message is visible after the field loses focus.';

type Overrides = Partial<Session>;

export const completedConversation = (
  factory: SessionFactory,
  overrides: Overrides = {},
  messages?: SessionMessage[],
) => {
  const runId = factory.runId();
  const turn = messages ?? [
    factory.operator(LOGIN_PROMPT, { runId }),
    factory.agent(LOGIN_REPLY, { runId }),
  ];
  return factory.session({
    title: 'Fix login form validation',
    messages: turn,
    activities: messages ? [] : typicalActivities(factory, runId),
    ...overrides,
  });
};

export const runningConversation = (
  factory: SessionFactory,
  overrides: Overrides = {},
  replySoFar = '',
) => {
  const runId = factory.runId();
  const messages = [
    factory.operator(LOGIN_PROMPT, {
      runId,
      state: 'running',
      createdAt: factory.clock.minutesAgo(2),
    }),
    ...(replySoFar
      ? [
          factory.agent(replySoFar, {
            runId,
            state: 'running',
            completedAt: null,
          }),
        ]
      : []),
  ];
  return factory.session({
    title: 'Fix login form validation',
    status: 'running',
    runId,
    messages,
    activity: 'Reading src/login/login-form.tsx',
    ...overrides,
  });
};

export const previousTurn = (factory: SessionFactory) =>
  factory.exchange(
    'Explain how the login form validates the email.',
    'It calls `isEmail` on every change and stores the result in `valid`.',
    { minutesAgo: 30 },
  );
