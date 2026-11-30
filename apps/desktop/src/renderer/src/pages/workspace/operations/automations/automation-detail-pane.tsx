import {
  automationValues,
  duplicateValues,
  type AutomationValues,
} from '@/features/edit-automation';
import { entityKey } from '@/shared/lib/host-key';
import type { SettingsPage } from '@/widgets/settings';
import { AutomationDetail } from '@/widgets/automations';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import type { Dispatch, SetStateAction } from 'react';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';

type AutomationDetailPaneProps = {
  automationView: string | null;
  automationJob: ScheduledJob | undefined;
  editor: {
    initial: AutomationValues;
    jobKey: string;
    navigation: number;
  } | null;
  automation: string;
  openAutomations: (target?: string) => void;
  store: WorkspaceStore;
  automations: WorkspaceAutomations;
  automationPending: Record<string, boolean>;
  automationErrors: Record<string, string>;
  runBlockedReason: (job: ScheduledJob) => string;
  hostOffline: (hostId: string) => string;
  runAutomationNow: (job: ScheduledJob) => Promise<void>;
  openInbox: () => void;
  setAutomationActive: (job: ScheduledJob, active: boolean) => Promise<void>;
  setAccountSettingsHostId: Dispatch<SetStateAction<string | undefined>>;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  openAutomationEditor: (initial: AutomationValues, jobKey?: string) => void;
  deleteAutomation: (job: ScheduledJob) => Promise<boolean>;
  stopAutomationRun: (job: ScheduledJob, run: ScheduledJobRun) => Promise<void>;
  resolveAutomation: (
    job: ScheduledJob,
    action: 'approve' | 'acknowledge-notice',
  ) => Promise<void>;
  select: (id: string, targetId?: string) => void;
};

export function AutomationDetailPane({
  automationView,
  automationJob,
  editor,
  automation,
  openAutomations,
  store,
  automations,
  automationPending,
  automationErrors,
  runBlockedReason,
  hostOffline,
  runAutomationNow,
  openInbox,
  setAutomationActive,
  setAccountSettingsHostId,
  setSettingsPage,
  openAutomationEditor,
  deleteAutomation,
  stopAutomationRun,
  resolveAutomation,
  select,
}: AutomationDetailPaneProps) {
  return (
    <>
      {' '}
      {automationView === 'detail' && automationJob && !editor && (
        <AutomationDetail
          key={automation}
          job={automationJob}
          onClose={() => openAutomations()}
          computer={store.computers.find(
            computer => computer.id === automationJob.hostId,
          )}
          runs={automations.runs(automationJob).runs}
          runsLoading={automations.runs(automationJob).loading}
          runsError={automations.runs(automationJob).error}
          hasMoreRuns={!!automations.runs(automationJob).nextCursor}
          reviews={store.reviews}
          pending={!!automationPending[automation]}
          error={automationErrors[automation] ?? ''}
          runBlockedReason={runBlockedReason(automationJob)}
          editBlockedReason={hostOffline(automationJob.hostId)}
          onRunNow={() => void runAutomationNow(automationJob)}
          onInbox={openInbox}
          onSetActive={active =>
            void setAutomationActive(automationJob, active)
          }
          onEdit={() => {
            if (automationJob.profileOwnership) {
              setAccountSettingsHostId(automationJob.hostId);
              setSettingsPage('your-setup');
            } else {
              openAutomationEditor(
                automationValues(automationJob),
                entityKey(automationJob),
              );
            }
          }}
          onDuplicate={() =>
            openAutomationEditor(duplicateValues(automationJob))
          }
          onDelete={() => deleteAutomation(automationJob)}
          onStop={run => void stopAutomationRun(automationJob, run)}
          onApprove={() => void resolveAutomation(automationJob, 'approve')}
          onSession={select}
          onLoadMore={() =>
            void automations.loadRuns(
              automationJob,
              automations.runs(automationJob).nextCursor,
            )
          }
          onRetryRuns={() => void automations.loadRuns(automationJob)}
        />
      )}
    </>
  );
}
