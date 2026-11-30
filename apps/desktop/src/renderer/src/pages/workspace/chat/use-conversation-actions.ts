import {
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import type { DesktopSession as Session } from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { entityKey } from '@/shared/lib/host-key';
import { desktopApi } from '../model/use-sessions';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

export function useConversationActionState() {
  const [compactTarget, setCompactTarget] = useState<Session | null>(null);
  const clearAttempt = useRef<{
    source: string;
    revision: number;
    id: string;
  } | null>(null);
  const clearing = useRef(false);
  const [compactError, setCompactError] = useState('');
  return {
    compactTarget,
    setCompactTarget,
    clearAttempt,
    clearing,
    compactError,
    setCompactError,
  };
}

type UseConversationActionsInput = {
  setThreadActionPending: Dispatch<SetStateAction<boolean>>;
  setCompactError: Dispatch<SetStateAction<string>>;
  store: WorkspaceStore;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  threadActionPending: boolean;
  supportsCompaction: (hostId: string) => boolean;
  clearing: RefObject<boolean>;
  navigationVersion: RefObject<number>;
  clearAttempt: RefObject<{
    source: string;
    revision: number;
    id: string;
  } | null>;
  select: (id: string, targetId?: string) => void;
};

export function useConversationActions({
  setThreadActionPending,
  setCompactError,
  store,
  setErrors,
  threadActionPending,
  supportsCompaction,
  clearing,
  navigationVersion,
  clearAttempt,
  select,
}: UseConversationActionsInput) {
  const compactSession = async (target: Session, instructions?: string) => {
    setThreadActionPending(true);
    setCompactError('');
    const key = entityKey(target);
    try {
      const session = await desktopApi(target.hostId).compactSession({
        sessionId: target.id,
        revision: target.revision,
        ...(instructions ? { instructions } : {}),
      });
      store.merge([session]);
      setErrors(previous => ({ ...previous, [key]: '' }));
      return true;
    } catch (error) {
      const detail = `The conversation could not be compacted. ${errorDetail(error)}`;
      if (instructions) setCompactError(detail);
      else setErrors(previous => ({ ...previous, [key]: detail }));
      return false;
    } finally {
      setThreadActionPending(false);
    }
  };
  const managedSession = (session: Session) =>
    session.role === 'worker' ||
    !!session.workflowRunId ||
    !!session.scheduledJobId;
  const threadActionBusy = (session: Session) =>
    threadActionPending ||
    !store.hostReady(session.hostId) ||
    session.status === 'running' ||
    session.status === 'stopping';
  const runConversationCommand = async (
    command: 'clear' | 'compact',
    target: Session,
  ) => {
    const key = entityKey(target);
    const computer = store.computers.find(item => item.id === target.hostId);
    const unavailable = managedSession(target)
      ? 'This conversation is managed by its parent run.'
      : !store.hostReady(target.hostId)
        ? 'Connect this computer to use the command.'
        : threadActionBusy(target)
          ? 'Wait for the current action to finish or use Stop.'
          : command === 'compact' && !supportsCompaction(target.hostId)
            ? 'Conversation compaction is unavailable on this computer.'
            : command === 'clear' &&
                !computer?.capabilities.includes('fresh-conversation')
              ? 'Update the host on this computer to use /clear.'
              : '';
    if (unavailable) {
      setErrors(previous => ({ ...previous, [key]: unavailable }));
      return;
    }
    if (command === 'compact') {
      await compactSession(target);
      return;
    }
    if (clearing.current) return;
    clearing.current = true;
    setThreadActionPending(true);
    const origin = navigationVersion.current;
    try {
      if (
        clearAttempt.current?.source !== key ||
        clearAttempt.current.revision !== target.revision
      )
        clearAttempt.current = {
          source: key,
          revision: target.revision,
          id: crypto.randomUUID(),
        };
      const session = await desktopApi(target.hostId).createSession({
        requestId: clearAttempt.current.id,
        title: 'New conversation',
        provider: target.provider,
        model: target.model,
        mode: 'read-only',
        profileId: target.profileId,
        freshFrom: { sessionId: target.id, revision: target.revision },
      });
      clearAttempt.current = null;
      store.merge([session]);
      if (target.mode === 'full-access')
        setErrors(previous => ({
          ...previous,
          [entityKey(session)]:
            'The new conversation starts in Read-only. Full access requires its own confirmation.',
        }));
      if (navigationVersion.current === origin) select(entityKey(session));
    } catch (failure) {
      setErrors(previous => ({ ...previous, [key]: errorDetail(failure) }));
    } finally {
      clearing.current = false;
      setThreadActionPending(false);
    }
  };
  return {
    compactSession,
    managedSession,
    threadActionBusy,
    runConversationCommand,
  };
}
