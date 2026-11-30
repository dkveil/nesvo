import type { AssistantContext } from '@/widgets/workflow-assistant';
import { entityKey } from '@/shared/lib/host-key';
import { AutomationList } from '@/widgets/automations';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import type { Dispatch, SetStateAction, ReactElement } from 'react';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';
import type { Computer } from '@nesvo/contracts';

type AutomationsPaneProps = {
  setAssistantDrawerHost: Dispatch<SetStateAction<HTMLDivElement | null>>;
  automations: WorkspaceAutomations;
  store: WorkspaceStore;
  latestRun: (job: ScheduledJob) => ScheduledJobRun | undefined;
  automationNotices: string[];
  automationPending: Record<string, boolean>;
  automationErrors: Record<string, string>;
  automationComputers: Computer[];
  runBlockedReason: (job: ScheduledJob) => string;
  createAutomation: () => void;
  openAutomations: (target?: string) => void;
  runAutomationNow: (job: ScheduledJob) => Promise<void>;
  setAutomationActive: (job: ScheduledJob, active: boolean) => Promise<void>;
  assistantAddedAutomations: (hostId: string) => string[];
  workflowsSource: { hostId: string; directory: string };
  assistantDock: (
    hostId: string,
    directory: string,
    context: AssistantContext,
    onApplied: () => void,
  ) => ReactElement;
  refreshAfterAssistant: (hostId: string) => void;
};

export function AutomationsPane({
  setAssistantDrawerHost,
  automations,
  store,
  latestRun,
  automationNotices,
  automationPending,
  automationErrors,
  automationComputers,
  runBlockedReason,
  createAutomation,
  openAutomations,
  runAutomationNow,
  setAutomationActive,
  assistantAddedAutomations,
  workflowsSource,
  assistantDock,
  refreshAfterAssistant,
}: AutomationsPaneProps) {
  return (
    <div
      ref={setAssistantDrawerHost}
      className="relative flex min-h-0 min-w-0 flex-1 overflow-x-clip"
    >
      <AutomationList
        jobs={automations.jobs}
        computers={store.computers}
        latestRun={latestRun}
        loading={automations.loading}
        notices={automationNotices}
        pending={automationPending}
        errors={automationErrors}
        createBlockedReason={
          automationComputers.some(computer => store.hostReady(computer.id))
            ? ''
            : 'Connect a computer that supports automations.'
        }
        runBlockedReason={runBlockedReason}
        onCreate={createAutomation}
        onOpen={job => openAutomations(entityKey(job))}
        onRunNow={job => void runAutomationNow(job)}
        onSetActive={(job, active) => void setAutomationActive(job, active)}
        highlighted={assistantAddedAutomations(workflowsSource.hostId)}
      />
      {assistantDock(
        workflowsSource.hostId,
        workflowsSource.directory,
        {
          view: 'automations',
          workflowName: null,
          document: null,
          selection: [],
        },
        () => refreshAfterAssistant(workflowsSource.hostId),
      )}
    </div>
  );
}
