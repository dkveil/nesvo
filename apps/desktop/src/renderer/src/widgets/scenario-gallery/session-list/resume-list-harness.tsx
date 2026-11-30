import { ResumeSessionsDialog } from '@/features/resume-session/resume-sessions-dialog';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { DialogHarness } from './dialog-harness';
import { sessionWithStatus, sidebarFactory } from './sidebar-sessions';

type ResumeListHarnessProps = {
  context: ScenarioContext;
  empty?: boolean;
};

export const ResumeListHarness = ({
  context,
  empty = false,
}: ResumeListHarnessProps) => {
  const factory = sidebarFactory(context, 360);
  const failed = sessionWithStatus(factory, 'Update dependencies', 'failed', {
    error: 'Usage limit reached.',
  });
  const interrupted = sessionWithStatus(
    factory,
    'Host restarted mid-turn',
    'interrupted',
  );
  const noThread = sessionWithStatus(
    factory,
    'Lost provider thread',
    'failed',
    { providerSessionId: null, providerInitialized: false },
  );
  return (
    <DialogHarness
      render={close => (
        <ResumeSessionsDialog
          open
          onOpenChange={open => {
            if (!open) close();
          }}
          candidates={
            empty
              ? []
              : [
                  {
                    session: failed,
                    restartOnly: false,
                    selectedByDefault: true,
                  },
                  {
                    session: interrupted,
                    restartOnly: false,
                    selectedByDefault: true,
                  },
                  {
                    session: noThread,
                    restartOnly: true,
                    selectedByDefault: false,
                  },
                ]
          }
          computers={[localComputer()]}
          resume={async () => null}
        />
      )}
    />
  );
};
