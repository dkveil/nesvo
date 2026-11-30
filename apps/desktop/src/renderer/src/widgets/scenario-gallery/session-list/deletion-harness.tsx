import { useState } from 'react';
import type { DesktopSessionDeletion } from '@nesvo/contracts';
import type { Session } from '@/entities/session';
import { SessionDeletion } from '@/features/delete-session';
import { Button } from '@/shared/ui/button';
import type { ScenarioContext } from '../scenario';
import { stubApi } from '../fixtures/stub-api';
import { finishedSession, sidebarFactory } from './sidebar-sessions';

const noop = () => undefined;

const deletion = (session: Session, context: ScenarioContext) =>
  ({
    sessionId: session.id,
    sessionIds: [session.id],
    title: session.title,
    deletedAt: context.clock.minutesAgo(0),
    purgeAfter: context.clock.minutesAhead(60 * 24 * 30),
    hostId: 'local',
  }) satisfies DesktopSessionDeletion;

type DeletionHarnessProps = {
  context: ScenarioContext;
  fails?: boolean;
};

export const DeletionHarness = ({
  context,
  fails = false,
}: DeletionHarnessProps) => {
  const [session] = useState(() =>
    finishedSession(sidebarFactory(context, 347), 'Draft notes'),
  );
  const [target, setTarget] = useState<Session | null>(session);
  return (
    <div className="p-4">
      {!target && (
        <Button variant="outline" size="sm" onClick={() => setTarget(session)}>
          Reopen
        </Button>
      )}
      <SessionDeletion
        target={target}
        onClose={() => setTarget(null)}
        api={() =>
          stubApi({
            deleteSession: async () => {
              if (fails) throw new Error('The host refused to delete it.');
              return deletion(session, context);
            },
          })
        }
        onDeleted={noop}
        onRestored={noop}
      />
    </div>
  );
};
