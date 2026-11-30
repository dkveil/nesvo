import {
  AutomationEditor,
  type AutomationValues,
} from '@/features/edit-automation';
import { entityKey } from '@/shared/lib/host-key';
import type { SettingsPage } from '@/widgets/settings';
import type { ScheduledJob } from '@/entities/scheduled-job';
import { desktopApi } from '../../model/use-sessions';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';
import type { Computer } from '@nesvo/contracts';

type AutomationEditorDialogProps = {
  editor: {
    initial: AutomationValues;
    jobKey: string;
    navigation: number;
  } | null;
  editorJob: ScheduledJob | null;
  automationComputers: Computer[];
  store: WorkspaceStore;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  automations: WorkspaceAutomations;
  navigationVersion: RefObject<number>;
  setEditor: Dispatch<
    SetStateAction<{
      initial: AutomationValues;
      jobKey: string;
      navigation: number;
    } | null>
  >;
  openAutomations: (target?: string) => void;
};

export function AutomationEditorDialog({
  editor,
  editorJob,
  automationComputers,
  store,
  setSettingsPage,
  automations,
  navigationVersion,
  setEditor,
  openAutomations,
}: AutomationEditorDialogProps) {
  return (
    <>
      {' '}
      {editor && (
        <AutomationEditor
          key={editor.initial.id}
          initial={editor.initial}
          job={editorJob}
          editing={!!editor.jobKey}
          computers={automationComputers}
          statuses={hostId => store.providerStates(hostId)}
          onRefreshProvider={(provider, hostId) =>
            void store.refreshProvider(provider, hostId)
          }
          onManageComputers={() => setSettingsPage('computers')}
          onOpenPermissions={() => setSettingsPage('permissions')}
          reviewApi={desktopApi}
          onSave={(hostId, input, expectedRevision) =>
            window.nesvo.scheduledJobs.save(hostId, input, expectedRevision)
          }
          onRecover={async (hostId, id) => {
            await automations.reload(hostId);
            return (await window.nesvo.scheduledJobs.list(hostId)).find(
              job => job.id === id,
            );
          }}
          onSaved={job => {
            automations.mergeJobs([job]);
            if (navigationVersion.current !== editor.navigation) return;
            setEditor(null);
            openAutomations(entityKey(job));
          }}
          onClose={() => setEditor(null)}
        />
      )}
    </>
  );
}
