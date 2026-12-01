import { useState } from 'react';
import type { DesktopApi } from '@nesvo/contracts';
import { SessionCleanup } from '@/features/clean-up-sessions';
import { FinishAfterMergeDialog } from '@/features/merged-worktree-cleanup/finish-after-merge-dialog';
import { Toaster } from '@/shared/ui/sonner';
import { localComputer } from '../fixtures/computers';
import { stubApi } from '../fixtures/stub-api';
import type { ScenarioContext } from '../scenario';
import {
  changedAfterRead,
  cleanup,
  dirty,
  finished,
  worktreeSessions,
} from './cleanup-fixtures';
import { fail, nothing, pending } from './play';
export type SingleMode =
  | 'loading'
  | 'ready'
  | 'blocked'
  | 'read-error'
  | 'finishing'
  | 'finish-error'
  | 'finish-blocked';
export const SingleCleanup = ({
  context,
  mode,
}: {
  context: ScenarioContext;
  mode: SingleMode;
}) => {
  const [session] = useState(() => worktreeSessions(context)[0]!);
  const [api] = useState(() =>
    stubApi({
      readMergedWorktreeCleanup: () => {
        if (mode === 'loading') return pending();
        if (mode === 'read-error')
          return fail('GitHub CLI could not verify the merge state.');
        return Promise.resolve(
          cleanup(session, mode === 'blocked' ? dirty : {}),
        );
      },
      finishMergedWorktree: () => {
        if (mode === 'finishing') return pending();
        if (mode === 'finish-error')
          return fail('Git could not remove the worktree directory.');
        return Promise.resolve(changedAfterRead(session));
      },
    }),
  );
  return (
    <FinishAfterMergeDialog session={session} api={api} onClose={nothing} />
  );
};

export type BatchMode =
  | 'empty-loading'
  | 'partial-loading'
  | 'empty'
  | 'ready'
  | 'blocked'
  | 'read-error'
  | 'finishing'
  | 'partial-success'
  | 'finish-blocked'
  | 'success';
export const BatchCleanup = ({
  context,
  mode,
}: {
  context: ScenarioContext;
  mode: BatchMode;
}) => {
  const [open, setOpen] = useState(true);
  const [sessions] = useState(() => worktreeSessions(context).slice(0, 2));
  const [computer] = useState(localComputer);
  const [api] = useState(() => {
    const read: DesktopApi['readMergedWorktreeCleanup'] = ({ sessionId }) => {
      const session = sessions.find(item => item.id === sessionId)!;
      const second = session === sessions[1];
      if (mode === 'empty-loading' || (mode === 'partial-loading' && second))
        return pending();
      if (mode === 'read-error' && second)
        return fail('Could not read the worktree on this computer.');
      if (mode === 'empty')
        return Promise.resolve(
          cleanup(session, {
            pullRequest: { ...cleanup(session).pullRequest, state: 'open' },
          }),
        );
      return Promise.resolve(
        cleanup(session, mode === 'blocked' && second ? dirty : {}),
      );
    };
    const finish: DesktopApi['finishMergedWorktree'] = ({ sessionId }) => {
      const session = sessions.find(item => item.id === sessionId)!;
      if (mode === 'finishing') return pending();
      if (mode === 'partial-success' && session === sessions[1])
        return fail('Git could not remove this worktree.');
      if (mode === 'finish-blocked' && session === sessions[1])
        return Promise.resolve(changedAfterRead(session));
      return Promise.resolve(finished(session));
    };
    return stubApi({
      readMergedWorktreeCleanup: read,
      finishMergedWorktree: finish,
    });
  });
  return (
    <>
      <SessionCleanup
        open={open}
        onOpenChange={setOpen}
        sessions={sessions}
        computers={[computer]}
        busyKeys={new Set()}
        isEligibleHost={() => true}
        setArchived={async () => true}
        merged={{
          candidates: sessions,
          read: session =>
            api.readMergedWorktreeCleanup({ sessionId: session.id }),
          finish: session =>
            api.finishMergedWorktree({
              sessionId: session.id,
              revision: session.revision,
            }),
        }}
      />
      {mode === 'success' && <Toaster />}
    </>
  );
};
