import type { DesktopSession as Session, WorkflowRun } from '@nesvo/contracts';
import type { ModeChoice } from '@/features/session-mode/mode-choices';
import type { Provider } from '@/entities/session';
import { entityKey } from '@/shared/lib/host-key';
import { FullAccessDialog } from '@/features/session-mode/full-access-dialog';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type FullAccessDialogsProps = {
  workflowFullAccess: {
    run: WorkflowRun;
    hostId: string;
    provider: Provider;
  } | null;
  setWorkflowFullAccess: Dispatch<
    SetStateAction<{
      run: WorkflowRun;
      hostId: string;
      provider: Provider;
    } | null>
  >;
  confirmedWorkflow: RefObject<string | null>;
  store: WorkspaceStore;
  fullAccessTarget: Session | null;
  setFullAccessTarget: Dispatch<SetStateAction<Session | null>>;
  setModeSelections: Dispatch<
    SetStateAction<Record<string, ModeChoice | null>>
  >;
  rememberWorkflowConfirmation: (runId: string) => void;
};

export function FullAccessDialogs({
  workflowFullAccess,
  setWorkflowFullAccess,
  confirmedWorkflow,
  store,
  fullAccessTarget,
  setFullAccessTarget,
  setModeSelections,
  rememberWorkflowConfirmation,
}: FullAccessDialogsProps) {
  return (
    <>
      {' '}
      {workflowFullAccess && (
        <FullAccessDialog
          directory={workflowFullAccess.run.directory}
          provider={workflowFullAccess.provider}
          onClose={() => {
            setWorkflowFullAccess(null);
            if (confirmedWorkflow.current !== workflowFullAccess.run.id)
              void window.nesvo.workflows
                .stopRun(workflowFullAccess.hostId, workflowFullAccess.run.id)
                .then(run => store.mergeWorkflowRuns([run]))
                .catch(() => undefined);
          }}
          onConfirm={async () => {
            await window.nesvo.claudeAutonomy(
              {
                action: 'confirm-full-access',
                sessionId: workflowFullAccess.run.sessionId!,
                directory: workflowFullAccess.run.directory,
              },
              workflowFullAccess.hostId,
            );
            rememberWorkflowConfirmation(workflowFullAccess.run.id);
          }}
        />
      )}
      {fullAccessTarget && (
        <FullAccessDialog
          directory={fullAccessTarget.directory}
          provider={fullAccessTarget.provider}
          onClose={() => setFullAccessTarget(null)}
          onConfirm={async () => {
            await window.nesvo.claudeAutonomy(
              {
                action: 'confirm-full-access',
                sessionId: fullAccessTarget.id,
                directory: fullAccessTarget.directory,
              },
              fullAccessTarget.hostId,
            );
            setModeSelections(previous => ({
              ...previous,
              [entityKey(fullAccessTarget)]: 'full-access',
            }));
          }}
        />
      )}
    </>
  );
}
