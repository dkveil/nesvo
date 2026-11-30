import { useRef, useState } from 'react';
import type { DesktopSession as Session } from '@nesvo/contracts';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { useScheduledJobs } from '../../use-scheduled-jobs';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseAutomationsStateInput = {
  store: WorkspaceStore;
};

export function useAutomationsState({ store }: UseAutomationsStateInput) {
  const [automationPending, setAutomationPending] = useState<
    Record<string, boolean>
  >({});
  const [automationErrors, setAutomationErrors] = useState<
    Record<string, string>
  >({});
  const runRequests = useRef<Record<string, { id: string; at: string }>>({});
  const automations = useScheduledJobs(store.computers);
  const jobOf = (
    session: Pick<Session, 'scheduledJobId' | 'hostId' | 'workflowRunId'>,
  ) =>
    session.scheduledJobId
      ? automations.jobs.find(
          job =>
            job.id === session.scheduledJobId && job.hostId === session.hostId,
        )
      : session.workflowRunId
        ? automations.jobs.find(
            job =>
              job.hostId === session.hostId &&
              automations
                .runs(job)
                .runs.some(run => run.workflowRunId === session.workflowRunId),
          )
        : undefined;
  const isAutomationSession = (session: Session) =>
    !!session.scheduledJobId || !!jobOf(session);
  const automationErrorKey = (session: Session) => {
    const job = jobOf(session);
    return job
      ? entityKey(job)
      : hostKey(session.scheduledJobId ?? '', session.hostId);
  };
  const automationLabel = (session: Session) => {
    const name = jobOf(session)?.name;
    return name ? `Automation ${name}` : 'An automation';
  };
  return {
    automationPending,
    setAutomationPending,
    automationErrors,
    setAutomationErrors,
    runRequests,
    automations,
    jobOf,
    isAutomationSession,
    automationErrorKey,
    automationLabel,
  };
}
