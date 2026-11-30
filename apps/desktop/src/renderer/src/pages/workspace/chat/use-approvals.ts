import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type {
  DecideDelegationInput,
  DecideSessionParentInput,
  DecideWorkerPlanInput,
  DesktopSession as Session,
  RespondApprovalInput,
} from '@nesvo/contracts';
import { errorDetail, providerModes } from '@/entities/session';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { useStageDecisions } from '@/widgets/session-stages';
import type { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import { desktopApi } from '../model/use-sessions';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseApprovalsInput = {
  store: WorkspaceStore;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  selectedHostId: string;
  autonomy: ReturnType<typeof useClaudeAutonomy>;
};

export function useApprovals({
  store,
  setErrors,
  selectedHostId,
  autonomy,
}: UseApprovalsInput) {
  const [approvalPending, setApprovalPending] = useState<
    Record<string, boolean>
  >({});
  const approvalRequests = useRef(new Set<string>());
  const [delegationPending, setDelegationPending] = useState<
    Record<string, boolean>
  >({});
  const delegationRequests = useRef(new Set<string>());
  const [parentPending, setParentPending] = useState<Record<string, boolean>>(
    {},
  );
  const stages = useStageDecisions({
    api: desktopApi,
    merge: sessions => store.merge(sessions),
    isEnabled: session =>
      !store.loading && !store.error && store.hostReady(session.hostId),
    modesFor: session =>
      providerModes(
        session.provider,
        store.providerStates(session.hostId)[session.provider].status,
      ),
  });
  const respondApproval = async (
    input: RespondApprovalInput,
    hostId = 'local',
  ) => {
    const session = store.sessions.find(
      item => item.id === input.sessionId && item.hostId === hostId,
    );
    const approval = session?.pendingApprovals.find(
      item => item.id === input.requestId,
    );
    if (
      !session ||
      !approval ||
      session.runId !== input.runId ||
      session.status !== 'running' ||
      !store.hostReady(hostId) ||
      store.loading ||
      store.error
    )
      return;
    const { sessionId, runId, requestId } = input;
    const key = `${hostKey(sessionId, hostId)}/${runId}/${requestId}`;
    if (approvalRequests.current.has(key)) return;
    approvalRequests.current.add(key);
    setApprovalPending(previous => ({ ...previous, [key]: true }));
    setErrors(previous => ({ ...previous, [hostKey(sessionId, hostId)]: '' }));
    try {
      store.merge([
        await desktopApi(hostId).respondApproval({
          ...input,
          ...(approval.fingerprint
            ? { fingerprint: approval.fingerprint }
            : {}),
        }),
      ]);
      if (input.allowScope && hostId === selectedHostId)
        void autonomy.execute({ action: 'read' }).catch(() => undefined);
    } catch (failure) {
      setErrors(previous => ({
        ...previous,
        [hostKey(sessionId, hostId)]:
          `Could not send the decision. ${errorDetail(failure)}`,
      }));
      try {
        await store.recover(hostId);
      } catch (recoveryFailure) {
        setErrors(previous => ({
          ...previous,
          [hostKey(sessionId, hostId)]:
            `${previous[hostKey(sessionId, hostId)] ?? ''} Could not refresh the conversation. ${errorDetail(recoveryFailure)}`,
        }));
      }
    } finally {
      approvalRequests.current.delete(key);
      setApprovalPending(previous => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  };
  const [restartingWorkers, setRestartingWorkers] = useState(false);
  const [workerRestartErrors, setWorkerRestartErrors] = useState<
    Record<string, string>
  >({});
  const continueWorkers = async (coordinator: Session, targets: Session[]) => {
    setRestartingWorkers(true);
    const failures: string[] = [];
    try {
      for (const worker of targets) {
        if (!worker.runId) continue;
        try {
          store.merge([
            await desktopApi(coordinator.hostId).continueWorker({
              sessionId: coordinator.id,
              workerId: worker.id,
              interruptedRunId: worker.runId,
              messageId: crypto.randomUUID(),
            }),
          ]);
        } catch (failure) {
          failures.push(`${worker.title} / ${errorDetail(failure)}`);
        }
      }
    } finally {
      setWorkerRestartErrors(previous => ({
        ...previous,
        [entityKey(coordinator)]: failures.join(' '),
      }));
      setRestartingWorkers(false);
    }
  };
  const continueCoordinator = async (session: Session) => {
    if (!session.coordinatorWait) return;
    store.merge([
      await desktopApi(session.hostId).continueCoordinator({
        sessionId: session.id,
        waitRunId: session.coordinatorWait.runId,
        messageId: crypto.randomUUID(),
      }),
    ]);
  };
  const decideSessionParent = async (
    input: DecideSessionParentInput,
    hostId = 'local',
  ) => {
    const sessionKey = hostKey(input.sessionId, hostId);
    const key = `${sessionKey}/${input.requestId}`;
    if (parentPending[key] || !store.hostReady(hostId)) return;
    setParentPending(previous => ({ ...previous, [key]: true }));
    setErrors(previous => ({ ...previous, [sessionKey]: '' }));
    try {
      store.merge([await desktopApi(hostId).decideSessionParent(input)]);
    } catch (failure) {
      setErrors(previous => ({
        ...previous,
        [sessionKey]: `Could not send the decision. ${errorDetail(failure)}`,
      }));
    } finally {
      setParentPending(previous => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  };
  const decideDelegation = async (
    input: DecideDelegationInput,
    hostId = 'local',
  ) => {
    const session = store.sessions.find(
      item => item.id === input.sessionId && item.hostId === hostId,
    );
    if (
      !session ||
      session.runId !== input.runId ||
      session.status !== 'running' ||
      !store.hostReady(hostId) ||
      store.loading ||
      store.error ||
      !session.delegations.some(
        delegation =>
          delegation.id === input.delegationId &&
          delegation.runId === input.runId &&
          delegation.status === 'pending',
      )
    )
      return;
    const { sessionId, runId, delegationId } = input;
    const key = `${hostKey(sessionId, hostId)}/${runId}/${delegationId}`;
    if (delegationRequests.current.has(key)) return;
    delegationRequests.current.add(key);
    setDelegationPending(previous => ({ ...previous, [key]: true }));
    setErrors(previous => ({ ...previous, [hostKey(sessionId, hostId)]: '' }));
    try {
      store.merge([await desktopApi(hostId).decideDelegation(input)]);
    } catch (failure) {
      setErrors(previous => ({
        ...previous,
        [hostKey(sessionId, hostId)]:
          `Could not send the worker decision. ${errorDetail(failure)}`,
      }));
      try {
        await store.recover(hostId);
      } catch (recoveryFailure) {
        setErrors(previous => ({
          ...previous,
          [hostKey(sessionId, hostId)]:
            `${previous[hostKey(sessionId, hostId)] ?? ''} Could not refresh the conversation. ${errorDetail(recoveryFailure)}`,
        }));
      }
    } finally {
      delegationRequests.current.delete(key);
      setDelegationPending(previous => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  };
  const decideWorkerPlan = async (
    input: DecideWorkerPlanInput,
    hostId = 'local',
  ) => {
    const session = store.sessions.find(
      item => item.id === input.sessionId && item.hostId === hostId,
    );
    if (
      !session ||
      session.runId !== input.runId ||
      session.status !== 'running' ||
      !store.hostReady(hostId) ||
      store.loading ||
      store.error ||
      !session.delegations.some(
        delegation =>
          delegation.id === input.delegationId &&
          delegation.runId === input.runId &&
          delegation.status === 'plan-ready',
      )
    )
      return;
    const { sessionId, runId, delegationId } = input;
    const key = `${hostKey(sessionId, hostId)}/${runId}/${delegationId}`;
    if (delegationRequests.current.has(key)) return;
    delegationRequests.current.add(key);
    setDelegationPending(previous => ({ ...previous, [key]: true }));
    setErrors(previous => ({ ...previous, [hostKey(sessionId, hostId)]: '' }));
    try {
      store.merge([await desktopApi(hostId).decideWorkerPlan(input)]);
    } catch (failure) {
      setErrors(previous => ({
        ...previous,
        [hostKey(sessionId, hostId)]:
          `Could not send the plan decision. ${errorDetail(failure)}`,
      }));
      try {
        await store.recover(hostId);
      } catch (recoveryFailure) {
        setErrors(previous => ({
          ...previous,
          [hostKey(sessionId, hostId)]:
            `${previous[hostKey(sessionId, hostId)] ?? ''} Could not refresh the conversation. ${errorDetail(recoveryFailure)}`,
        }));
      }
    } finally {
      delegationRequests.current.delete(key);
      setDelegationPending(previous => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  };
  return {
    approvalPending,
    delegationPending,
    parentPending,
    stages,
    respondApproval,
    restartingWorkers,
    workerRestartErrors,
    continueWorkers,
    continueCoordinator,
    decideSessionParent,
    decideDelegation,
    decideWorkerPlan,
  };
}
