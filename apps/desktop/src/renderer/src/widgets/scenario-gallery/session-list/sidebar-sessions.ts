import type { Session } from '@/entities/session';
import type { WorkflowRunStatus } from '@nesvo/contracts';
import type { ScenarioContext } from '../scenario';
import {
  createSessionFactory,
  type SessionFactory,
} from '../fixtures/sessions';
import { buildWorkflowRun } from '../fixtures/workflow-runs';
import type { DesktopWorkflowRun } from '@nesvo/contracts';

export const sidebarFactory = ({ clock }: ScenarioContext, namespace: number) =>
  createSessionFactory(clock, namespace);

type Overrides = Partial<Session>;

export const finishedSession = (
  factory: SessionFactory,
  title: string,
  overrides: Overrides = {},
) =>
  factory.session({
    title,
    messages: factory.exchange(
      'Fix the validation message on the login form.',
      'The message now appears when the field loses focus.',
      { minutesAgo: 40 },
    ),
    ...overrides,
  });

export const runningSession = (
  factory: SessionFactory,
  title: string,
  overrides: Overrides = {},
) => {
  const runId = factory.runId();
  return factory.session({
    title,
    status: 'running',
    runId,
    updatedAt: factory.clock.minutesAgo(0),
    messages: [
      factory.operator('Add tests for the password field.', {
        runId,
        state: 'running',
        createdAt: factory.clock.minutesAgo(2),
      }),
    ],
    ...overrides,
  });
};

export const sessionWithStatus = (
  factory: SessionFactory,
  title: string,
  status: Session['status'],
  overrides: Overrides = {},
) =>
  status === 'running' || status === 'stopping'
    ? runningSession(factory, title, { status, ...overrides })
    : finishedSession(factory, title, { status, ...overrides });

export const workflowSession = (
  factory: SessionFactory,
  status: WorkflowRunStatus,
  title: string,
): { session: Session; run: DesktopWorkflowRun } => {
  const runId = factory.id();
  const session = finishedSession(factory, title, {
    workflowRunId: runId,
    status: 'completed',
  });
  return {
    session,
    run: buildWorkflowRun({
      clock: factory.clock,
      id: runId,
      sessionId: session.id,
      status,
    }),
  };
};
