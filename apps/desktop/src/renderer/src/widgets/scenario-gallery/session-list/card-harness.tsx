import { listSubsessions } from '@nesvo/contracts';
import {
  ContextSection,
  SessionCard,
  SubsessionsSection,
  UsageSection,
} from '@/widgets/session-card';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { FIXTURE_COMMIT } from '../fixtures/fixture-id';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { usageStates } from '../fixtures/usage';
import {
  finishedSession,
  runningSession,
  sidebarFactory,
} from './sidebar-sessions';

const noop = () => undefined;

type CardHarnessProps = {
  context: ScenarioContext;
  connection: 'connecting' | 'ready' | 'unavailable';
  offline?: boolean;
  empty?: boolean;
};

export const CardHarness = ({
  context,
  connection,
  offline = false,
  empty = false,
}: CardHarnessProps) => {
  const factory = sidebarFactory(context, 351);
  const session = finishedSession(factory, 'Coordinate login fixes', {
    role: 'orchestrator',
    context: {
      usedTokens: 168_000,
      windowTokens: 200_000,
      reportedAt: context.clock.minutesAgo(2),
    },
    worktree: {
      projectDirectory: PROJECT_DIRECTORY,
      branch: 'nesvo/login-fixes',
      base: FIXTURE_COMMIT,
      state: 'active',
    },
  });
  const sessions = [
    session,
    runningSession(factory, 'Audit form accessibility', {
      role: 'worker',
      parentId: session.id,
    }),
    finishedSession(factory, 'Check focus order', {
      role: 'worker',
      parentId: session.id,
    }),
  ];
  return (
    <SessionCard
      id="scenario-session-card"
      computer={localComputer({
        status: offline ? 'disconnected' : 'connected',
      })}
      connection={connection}
      session={empty ? null : session}
      run={undefined}
      gitBranch={
        offline
          ? { kind: 'detached', sha: '3f9c2e1' }
          : { kind: 'branch', name: 'nesvo/login-fixes' }
      }
      workflow={null}
      workers={
        <SubsessionsSection
          entries={listSubsessions(session, sessions)}
          parentDirectory={session.directory}
          connected={!offline}
          onSession={noop}
          onStop={noop}
        />
      }
      usage={
        <UsageSection
          states={usageStates(context.clock, 'current-medium', 'stale')}
          connected={!offline}
        />
      }
      context={
        <ContextSection context={session.context} provider={session.provider} />
      }
      onComputers={noop}
      onFiles={noop}
      onRunWorkflow={noop}
      onClose={noop}
    />
  );
};
