import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import type {
  ConversationIdentity,
  SessionGroup,
  DesktopSession as Session,
  ForkSessionInput,
  PromptSkill,
} from '@nesvo/contracts';
import { errorDetail, type SessionFilterKeys } from '@/entities/session';
import { entityKey } from '@/shared/lib/host-key';
import type { ModelSelection } from '@/widgets/conversation';
import type { ModeChoice } from '@/features/session-mode/mode-choices';
import { useHousekeeping } from './use-housekeeping';
import { desktopApi } from '../model/use-sessions';
import { resumeCandidates } from '@/features/resume-session/resume-candidates';
import {
  canFinishAfterMerge,
  mergedCleanupCandidates,
} from '@/features/merged-worktree-cleanup/merged-candidates';
import { cachedPullRequest } from '@/entities/pull-request';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

export function useSessionActionState() {
  const [terminalPending, setTerminalPending] = useState('');
  const [terminalNames, setTerminalNames] = useState<Record<string, string>>(
    {},
  );
  const [terminalCommand, setTerminalCommand] = useState<{
    session: Session;
    command: string;
  } | null>(null);
  const [terminalCommandError, setTerminalCommandError] = useState('');
  const [transcriptImport, setTranscriptImport] = useState<{
    hostId: string;
    conversation: ConversationIdentity;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [restartTarget, setRestartTarget] = useState<Session | null>(null);
  const [resumeTarget, setResumeTarget] = useState<{
    session: Session;
    messageId: string;
  } | null>(null);
  const [resumeError, setResumeError] = useState('');
  const [bulkResumeOpen, setBulkResumeOpen] = useState(false);
  const [mergeTarget, setMergeTarget] = useState<Session | null>(null);
  const [forkTarget, setForkTarget] = useState<Session | null>(null);
  const [restartError, setRestartError] = useState('');
  const [finishingWorktree, setFinishingWorktree] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Session | null>(null);
  const [moveTarget, setMoveTarget] = useState<Session | null>(null);
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Session | null>(null);
  const [threadActionPending, setThreadActionPending] = useState(false);
  return {
    terminalPending,
    setTerminalPending,
    terminalNames,
    setTerminalNames,
    terminalCommand,
    setTerminalCommand,
    terminalCommandError,
    setTerminalCommandError,
    transcriptImport,
    setTranscriptImport,
    errors,
    setErrors,
    restartTarget,
    setRestartTarget,
    resumeTarget,
    setResumeTarget,
    resumeError,
    setResumeError,
    bulkResumeOpen,
    setBulkResumeOpen,
    mergeTarget,
    setMergeTarget,
    forkTarget,
    setForkTarget,
    restartError,
    setRestartError,
    finishingWorktree,
    setFinishingWorktree,
    renameTarget,
    setRenameTarget,
    moveTarget,
    setMoveTarget,
    cleanupOpen,
    setCleanupOpen,
    deleteTarget,
    setDeleteTarget,
    threadActionPending,
    setThreadActionPending,
  };
}

type UseHousekeepingActionsInput = {
  store: WorkspaceStore;
  openCreateInGroup: (hostId: string, group: SessionGroup) => void;
  setNavigationOpen: Dispatch<SetStateAction<boolean>>;
  setCleanupOpen: Dispatch<SetStateAction<boolean>>;
  filterKeys: SessionFilterKeys;
  setThreadActionPending: Dispatch<SetStateAction<boolean>>;
  select: (id: string, targetId?: string) => void;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  setForkTarget: Dispatch<SetStateAction<Session | null>>;
  setRestartError: Dispatch<SetStateAction<string>>;
  setModeSelections: Dispatch<
    SetStateAction<Record<string, ModeChoice | null>>
  >;
  setModelSelections: Dispatch<
    SetStateAction<Record<string, ModelSelection | null>>
  >;
  setRestartTarget: Dispatch<SetStateAction<Session | null>>;
  setResumeError: Dispatch<SetStateAction<string>>;
  setResumeTarget: Dispatch<
    SetStateAction<{
      session: Session;
      messageId: string;
    } | null>
  >;
  supportsResume: (hostId: string) => boolean;
  supportsMergedCleanup: (hostId: string) => boolean;
};

export function useHousekeepingActions({
  store,
  openCreateInGroup,
  setNavigationOpen,
  setCleanupOpen,
  filterKeys,
  setThreadActionPending,
  select,
  setErrors,
  setForkTarget,
  setRestartError,
  setModeSelections,
  setModelSelections,
  setRestartTarget,
  setResumeError,
  setResumeTarget,
  supportsResume,
  supportsMergedCleanup,
}: UseHousekeepingActionsInput) {
  const housekeeping = useHousekeeping(store, openCreateInGroup);
  const cleanupAvailable = store.computers.some(computer =>
    housekeeping.supports(computer.id),
  );
  const openCleanup = () => {
    setNavigationOpen(false);
    setCleanupOpen(true);
  };
  const cleanupBusyKeys = useMemo(
    () => new Set([...filterKeys['needs-me'], ...filterKeys.running]),
    [filterKeys],
  );
  const forkSession = async (
    target: Session,
    worktree?: ForkSessionInput['worktree'],
  ) => {
    setThreadActionPending(true);
    try {
      const fork = await desktopApi(target.hostId).forkSession({
        sessionId: target.id,
        ...(worktree ? { worktree } : {}),
      });
      store.merge([fork]);
      select(entityKey(fork));
    } catch (error) {
      const key = entityKey(target);
      setErrors(previous => ({ ...previous, [key]: errorDetail(error) }));
      select(key);
    } finally {
      setThreadActionPending(false);
    }
  };
  const chooseFork = async (target: Session) => {
    const supportsWorktree = store.computers
      .find(computer => computer.id === target.hostId)
      ?.capabilities.includes('session-worktree-tools');
    if (supportsWorktree) {
      setThreadActionPending(true);
      try {
        const git =
          target.worktree ||
          (
            await desktopApi(target.hostId).readGitBranch({
              directory: target.directory,
            })
          ).kind !== 'none';
        if (git) {
          setForkTarget(target);
          return;
        }
      } catch {
        await forkSession(target);
        return;
      } finally {
        setThreadActionPending(false);
      }
    }
    await forkSession(target);
  };
  const restartSession = async (target: Session) => {
    setThreadActionPending(true);
    setRestartError('');
    try {
      const session = await desktopApi(target.hostId).restartSession({
        sessionId: target.id,
        revision: target.revision,
      });
      store.merge([session]);
      const key = entityKey(session);
      setErrors(previous => ({ ...previous, [key]: '' }));
      setModeSelections(previous => ({ ...previous, [key]: null }));
      setModelSelections(previous => ({ ...previous, [key]: null }));
      setRestartTarget(null);
      select(key);
      return true;
    } catch (error) {
      setRestartError(errorDetail(error));
      return false;
    } finally {
      setThreadActionPending(false);
    }
  };
  const resumeSession = async (
    target: Session,
    messageId: string,
    text: string,
    promptSkill?: PromptSkill,
  ) => {
    setThreadActionPending(true);
    setResumeError('');
    try {
      const session = await desktopApi(target.hostId).resumeSession({
        sessionId: target.id,
        messageId,
        revision: target.revision,
        text,
        ...(promptSkill ? { promptSkill } : {}),
      });
      store.merge([session]);
      const key = entityKey(session);
      setErrors(previous => ({ ...previous, [key]: '' }));
      setResumeTarget(null);
      select(key);
      return true;
    } catch (error) {
      setResumeError(errorDetail(error));
      return false;
    } finally {
      setThreadActionPending(false);
    }
  };
  const resumeFromList = async (
    target: Session,
    messageId: string,
    text: string,
    promptSkill?: PromptSkill,
  ) => {
    try {
      const session = await desktopApi(target.hostId).resumeSession({
        sessionId: target.id,
        messageId,
        revision: target.revision,
        text,
        ...(promptSkill ? { promptSkill } : {}),
      });
      store.merge([session]);
      return null;
    } catch (error) {
      return errorDetail(error);
    }
  };
  const bulkResumeCandidates = resumeCandidates({
    sessions: store.sessions.filter(
      session => !session.archivedAt && store.hostReady(session.hostId),
    ),
    supportsResume,
  });
  const latestSession = (target: Session) =>
    store.sessions.find(session => entityKey(session) === entityKey(target)) ??
    target;
  const offersFinishAfterMerge = (session: Session) =>
    supportsMergedCleanup(session.hostId) &&
    store.hostReady(session.hostId) &&
    canFinishAfterMerge(session) &&
    !!session.pullRequest &&
    cachedPullRequest(session.hostId, session.pullRequest)?.state === 'merged';
  const mergedCleanup = {
    candidates: mergedCleanupCandidates(
      store.sessions,
      hostId => supportsMergedCleanup(hostId) && store.hostReady(hostId),
    ),
    read: (session: Session) =>
      desktopApi(session.hostId).readMergedWorktreeCleanup({
        sessionId: session.id,
      }),
    finish: (session: Session) =>
      desktopApi(session.hostId).finishMergedWorktree({
        sessionId: session.id,
        revision: latestSession(session).revision,
      }),
  };
  const openResume = (session: Session) => {
    setResumeError('');
    setResumeTarget({ session, messageId: crypto.randomUUID() });
  };
  return {
    housekeeping,
    cleanupAvailable,
    openCleanup,
    cleanupBusyKeys,
    forkSession,
    chooseFork,
    restartSession,
    resumeSession,
    resumeFromList,
    bulkResumeCandidates,
    latestSession,
    offersFinishAfterMerge,
    mergedCleanup,
    openResume,
  };
}
