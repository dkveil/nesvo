import type { DesktopSession as Session } from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import {
  newAutomationValues,
  type AutomationValues,
} from '@/features/edit-automation';
import { entityKey } from '@/shared/lib/host-key';
import { Button } from '@/shared/ui/button';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import { supportsScheduledJobs } from '../../use-scheduled-jobs';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';

type CreateAutomationsPageInput = {
  store: WorkspaceStore;
  isAutomationSession: (session: Session) => boolean;
  stopWorkflowRun: (hostId: string, workflowRunId: string) => Promise<string>;
  stop: (target?: Session | undefined) => Promise<string>;
  setAutomationErrors: Dispatch<SetStateAction<Record<string, string>>>;
  automationErrorKey: (session: Session) => string;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  automationLabel: (session: Session) => string;
  automation: string;
  automations: WorkspaceAutomations;
  setAutomationPending: Dispatch<SetStateAction<Record<string, boolean>>>;
  hostOffline: (hostId: string) => string;
  automationPending: Record<string, boolean>;
  runRequests: RefObject<Record<string, { id: string; at: string }>>;
  openAutomations: (target?: string) => void;
  setEditor: Dispatch<
    SetStateAction<{
      initial: AutomationValues;
      jobKey: string;
      navigation: number;
    } | null>
  >;
  navigationVersion: RefObject<number>;
  editor: {
    initial: AutomationValues;
    jobKey: string;
    navigation: number;
  } | null;
};

export function createAutomationsPage({
  store,
  isAutomationSession,
  stopWorkflowRun,
  stop,
  setAutomationErrors,
  automationErrorKey,
  setErrors,
  automationLabel,
  automation,
  automations,
  setAutomationPending,
  hostOffline,
  automationPending,
  runRequests,
  openAutomations,
  setEditor,
  navigationVersion,
  editor,
}: CreateAutomationsPageInput) {
  const runningSessions = store.sessions.filter(
    session => session.status === 'running' || session.status === 'stopping',
  );
  const runningAutomations = runningSessions.filter(isAutomationSession);
  const stopAutomation = async (session: Session, reportKey = '') => {
    const error =
      !session.scheduledJobId && session.workflowRunId
        ? await stopWorkflowRun(session.hostId, session.workflowRunId)
        : await stop(session);
    if (!error || !isAutomationSession(session)) return;
    setAutomationErrors(previous => ({
      ...previous,
      [automationErrorKey(session)]: error,
    }));
    if (reportKey) setErrors(previous => ({ ...previous, [reportKey]: error }));
  };
  const stopAutomationRun = async (job: ScheduledJob, run: ScheduledJobRun) => {
    if (run.workflowRunId) {
      const error = await stopWorkflowRun(run.hostId, run.workflowRunId);
      if (error)
        setAutomationErrors(previous => ({
          ...previous,
          [entityKey(job)]: error,
        }));
      return;
    }
    const session = store.sessions.find(
      item => item.id === run.sessionId && item.hostId === run.hostId,
    );
    if (session) await stopAutomation(session);
  };
  const automationBusy = (session: Session, reportKey = '') => (
    <>
      {automationLabel(session)} is running ·{' '}
      <Button
        type="button"
        variant="link"
        size="inline"
        disabled={
          session.status !== 'running' || !store.hostReady(session.hostId)
        }
        onClick={() => void stopAutomation(session, reportKey)}
      >
        {session.status === 'stopping' ? 'Stopping…' : 'Stop'}
      </Button>
    </>
  );
  const automationComputers = store.computers.filter(supportsScheduledJobs);
  const automationJob =
    automation && automation !== 'list'
      ? automations.jobs.find(job => entityKey(job) === automation)
      : undefined;
  const automationView = automation
    ? automationJob
      ? 'detail'
      : 'list'
    : null;
  const setAutomationState = (key: string, pending: boolean, error = '') => {
    setAutomationPending(previous => ({ ...previous, [key]: pending }));
    setAutomationErrors(previous => ({ ...previous, [key]: error }));
  };
  const runBlockedReason = (job: ScheduledJob) => {
    const offline = hostOffline(job.hostId);
    if (offline) return offline;
    if (job.redCi)
      return 'Starts when a tracked pull request has failing checks.';
    const running = runningSessions.find(
      session =>
        session.hostId === job.hostId && session.scheduledJobId === job.id,
    );
    return running ? `${automationLabel(running)} is running.` : '';
  };
  const runAutomationNow = async (job: ScheduledJob) => {
    const key = entityKey(job);
    if (automationPending[key] || runBlockedReason(job)) return;
    const prior = runRequests.current[key];
    const settled =
      !prior ||
      automations
        .runs(job)
        .runs.some(
          run => run.trigger === 'manual' && (run.startedAt ?? '') >= prior.at,
        );
    const request = settled
      ? { id: crypto.randomUUID(), at: new Date().toISOString() }
      : prior;
    runRequests.current[key] = request;
    setAutomationState(key, true);
    try {
      automations.mergeRuns([
        await window.nesvo.scheduledJobs.runNow(job.hostId, job.id, request.id),
      ]);
      delete runRequests.current[key];
      setAutomationState(key, false);
    } catch (failure) {
      const detail = errorDetail(failure);
      if (/busy|not found|already in use/i.test(detail))
        delete runRequests.current[key];
      setAutomationState(key, false, `Could not start the run. ${detail}`);
    }
  };
  const decideAutomationStart = async (
    job: ScheduledJob,
    decision: 'start' | 'skip',
  ) => {
    const key = entityKey(job);
    if (!job.pendingStart || automationPending[key] || hostOffline(job.hostId))
      return;
    setAutomationState(key, true);
    try {
      automations.mergeJobs([
        await window.nesvo.scheduledJobs.decideStart(job.hostId, {
          id: job.id,
          pendingId: job.pendingStart.id,
          decision,
        }),
      ]);
      setAutomationState(key, false);
    } catch (failure) {
      setAutomationState(
        key,
        false,
        `Could not ${decision} the automation. ${errorDetail(failure)}`,
      );
      void automations.reload(job.hostId);
    }
  };
  const resolveAutomation = async (
    job: ScheduledJob,
    action: 'approve' | 'acknowledge-notice',
  ) => {
    const key = entityKey(job);
    if (automationPending[key] || hostOffline(job.hostId)) return;
    const input =
      action === 'approve'
        ? job.approval && {
            action,
            id: job.id,
            expectedRevision: job.revision,
            hash: job.approval.hash,
          }
        : job.notice && { action, id: job.id, noticeId: job.notice.id };
    if (!input) return;
    setAutomationState(key, true);
    try {
      automations.mergeJobs([
        await window.nesvo.scheduledJobs.resolve(job.hostId, input),
      ]);
      setAutomationState(key, false);
    } catch (failure) {
      setAutomationState(
        key,
        false,
        `Could not update the automation. ${errorDetail(failure)}`,
      );
      void automations.reload(job.hostId);
    }
  };
  const setAutomationActive = async (job: ScheduledJob, active: boolean) => {
    const key = entityKey(job);
    if (automationPending[key]) return;
    setAutomationState(key, true);
    try {
      automations.mergeJobs([
        await window.nesvo.scheduledJobs.setActive(
          job.hostId,
          job.id,
          active,
          job.revision,
        ),
      ]);
      setAutomationState(key, false);
    } catch (failure) {
      setAutomationState(
        key,
        false,
        `Could not ${active ? 'resume' : 'pause'} the automation. ${errorDetail(failure)}`,
      );
      void automations.reload(job.hostId);
    }
  };
  const deleteAutomation = async (job: ScheduledJob) => {
    const key = entityKey(job);
    setAutomationState(key, true);
    try {
      await window.nesvo.scheduledJobs.delete(job.hostId, job.id, job.revision);
      automations.removeJob(job);
      setAutomationState(key, false);
      openAutomations();
      return true;
    } catch (failure) {
      setAutomationState(
        key,
        false,
        `Could not delete the automation. ${errorDetail(failure)}`,
      );
      return false;
    }
  };
  const defaultAutomationHost =
    automationComputers.find(computer => store.hostReady(computer.id))?.id ??
    'local';
  const openAutomationEditor = (initial: AutomationValues, jobKey = '') =>
    setEditor({ initial, jobKey, navigation: ++navigationVersion.current });
  const createAutomation = () => {
    const states = store.providerStates(defaultAutomationHost);
    openAutomationEditor(
      newAutomationValues(
        defaultAutomationHost,
        'Claude Code',
        states['Claude Code'].status?.models[0]?.id ?? 'default',
      ),
    );
  };
  const editorJob = editor?.jobKey
    ? (automations.jobs.find(job => entityKey(job) === editor.jobKey) ?? null)
    : null;
  const automationNotices = [
    ...store.computers
      .filter(
        computer =>
          computer.status === 'connected' && !supportsScheduledJobs(computer),
      )
      .map(
        computer =>
          `${computer.name} runs an older Nesvo host. Update it to use automations there.`,
      ),
    ...Object.values(automations.hostErrors).filter(Boolean),
  ];
  const latestRun = (job: ScheduledJob): ScheduledJobRun | undefined =>
    automations.runs(job).runs[0];
  return {
    runningAutomations,
    stopAutomationRun,
    automationBusy,
    automationComputers,
    automationJob,
    automationView,
    runBlockedReason,
    runAutomationNow,
    decideAutomationStart,
    resolveAutomation,
    setAutomationActive,
    deleteAutomation,
    openAutomationEditor,
    createAutomation,
    editorJob,
    automationNotices,
    latestRun,
  };
}
