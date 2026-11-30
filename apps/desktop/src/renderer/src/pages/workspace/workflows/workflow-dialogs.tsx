import type { WorkflowImportOffer } from '@nesvo/contracts';
import {
  NewWorkflowDialog,
  type NewWorkflowDraft,
} from '@/features/new-workflow/new-workflow-dialog';
import { ImportWorkflowDialog } from '@/features/import-workflow';
import {
  ShareWorkflowDialog,
  type ShareTarget,
} from '@/features/share-workflow';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import type { SettingsPage } from '@/widgets/settings';
import type { Dispatch, SetStateAction, ComponentProps } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type WorkflowDialogsProps = {
  shareTarget: ShareTarget | null;
  setShareTarget: Dispatch<SetStateAction<ShareTarget | null>>;
  importOffers: WorkflowImportOffer[];
  importFolders: ComponentProps<typeof ImportWorkflowDialog>['folders'];
  setImportOffers: Dispatch<SetStateAction<WorkflowImportOffer[]>>;
  setDefinitionsRefresh: Dispatch<SetStateAction<number>>;
  openWorkflowEditor: (hostId: string, directory: string, name: string) => void;
  newWorkflow: {
    hostId: string;
    directory: string;
  } | null;
  store: WorkspaceStore;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  createWorkflow: (draft: NewWorkflowDraft) => Promise<void>;
  setNewWorkflow: Dispatch<
    SetStateAction<{
      hostId: string;
      directory: string;
    } | null>
  >;
};

export function WorkflowDialogs({
  shareTarget,
  setShareTarget,
  importOffers,
  importFolders,
  setImportOffers,
  setDefinitionsRefresh,
  openWorkflowEditor,
  newWorkflow,
  store,
  setSettingsPage,
  createWorkflow,
  setNewWorkflow,
}: WorkflowDialogsProps) {
  return (
    <>
      {' '}
      <ShareWorkflowDialog
        target={shareTarget}
        api={window.nesvo.sharing}
        onOpenChange={open => {
          if (!open) setShareTarget(null);
        }}
      />
      <ImportWorkflowDialog
        offer={importOffers[0] ?? null}
        folders={importFolders}
        api={window.nesvo.sharing}
        onClose={() => setImportOffers(current => current.slice(1))}
        onImported={imported => {
          setImportOffers(current => current.slice(1));
          setDefinitionsRefresh(version => version + 1);
          openWorkflowEditor(
            'local',
            imported.directory,
            imported.workflowName,
          );
        }}
      />
      {newWorkflow && (
        <NewWorkflowDialog
          hostId={newWorkflow.hostId}
          directory={newWorkflow.directory}
          computers={store.computers}
          existingNames={async (hostId, directory) =>
            (
              await window.nesvo.workflows.listDefinitions(hostId, {
                directory,
              })
            ).workflows.map(workflow => workflow.name)
          }
          onManageComputers={() => setSettingsPage('computers')}
          onCreate={createWorkflow}
          onClose={() => setNewWorkflow(null)}
        />
      )}
    </>
  );
}

type LeaveWorkflowEditorDialogProps = {
  leaveEditor: (() => void) | null;
  setLeaveEditor: Dispatch<SetStateAction<(() => void) | null>>;
  setEditorDirty: Dispatch<SetStateAction<boolean>>;
};

export function LeaveWorkflowEditorDialog({
  leaveEditor,
  setLeaveEditor,
  setEditorDirty,
}: LeaveWorkflowEditorDialogProps) {
  return (
    <ConfirmDialog
      open={leaveEditor !== null}
      onOpenChange={open => {
        if (!open) setLeaveEditor(null);
      }}
      title="Leave the graph editor?"
      description="The workflow has unsaved changes. Leaving drops the edits made since the last save."
      cancelLabel="Keep editing"
      confirmLabel="Discard and leave"
      onConfirm={() => {
        const proceed = leaveEditor;
        setEditorDirty(false);
        proceed?.();
      }}
    />
  );
}
