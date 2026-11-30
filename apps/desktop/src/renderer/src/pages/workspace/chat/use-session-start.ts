import {
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import {
  type CreateSessionInput,
  type DesktopSession as Session,
  type CodeComment,
  type MessageAttachment,
  type SessionMode,
  type StartWorkflowTaskInput,
  autonomyTargetModes,
} from '@nesvo/contracts';
import type { ThreadSetup } from '@/features/new-thread';
import {
  applyNewSessionDefaults,
  readNewSessionDefaults,
} from '@/features/new-thread/new-session-defaults';
import type { useDefaultSessionFolders } from '@/features/default-session-folder';
import { entityKey } from '@/shared/lib/host-key';
import type { SelectedSkill } from '@/features/select-skill';
import type { ModelSelection } from '@/widgets/conversation';
import type { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { supportsWorktreeRecipes } from '@/entities/worktree-recipe';
import { desktopApi } from '../model/use-sessions';
import {
  expandReferences,
  type useFileReferences,
  type FileReference,
} from '@/features/file-mentions/references';
import type { useComposerAttachments } from '@/features/attach-files/use-composer-attachments';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseSessionStartStateInput = {
  initialSessionProvider: 'Claude Code' | 'Codex' | null | undefined;
  defaultFolders: ReturnType<typeof useDefaultSessionFolders>;
};

export function useSessionStartState({
  initialSessionProvider,
  defaultFolders,
}: UseSessionStartStateInput) {
  const [creationGroup, setCreationGroup] = useState<{
    hostId: string;
    groupId: string;
  } | null>(null);
  const threadRequest = useRef(false);
  const pendingCreation = useRef<{
    fingerprint: string;
    requestId: string;
  } | null>(null);
  const [threadSetup, setThreadSetup] = useState<ThreadSetup>(() =>
    applyNewSessionDefaults({
      hostId: 'local',
      provider: initialSessionProvider ?? 'Claude Code',
      model: initialSessionProvider === 'Codex' ? '' : 'default',
      effort: '',
      mode: 'read-only',
      directory: '',
    }),
  );
  const threadFolder = defaultFolders.folders[threadSetup.hostId];
  const [filledFolderHost, setFilledFolderHost] = useState('');
  if (
    threadFolder &&
    filledFolderHost !== threadSetup.hostId &&
    !threadSetup.directory.trim()
  ) {
    setFilledFolderHost(threadSetup.hostId);
    setThreadSetup({ ...threadSetup, directory: threadFolder });
  }
  return {
    creationGroup,
    setCreationGroup,
    threadRequest,
    pendingCreation,
    threadSetup,
    setThreadSetup,
  };
}

type UseSessionStartInput = {
  threadSetup: ThreadSetup;
  draftVersions: RefObject<Record<string, number>>;
  newThreadDraftKey: string;
  newThreadReferenceKey: string;
  threadRequest: RefObject<boolean>;
  sendingRef: RefObject<boolean>;
  store: WorkspaceStore;
  navigationVersion: RefObject<number>;
  creationGroup: {
    hostId: string;
    groupId: string;
  } | null;
  pendingCreation: RefObject<{ fingerprint: string; requestId: string } | null>;
  computerAutonomy: ReturnType<typeof useComputerAutonomy>;
  setCreationGroup: Dispatch<
    SetStateAction<{
      hostId: string;
      groupId: string;
    } | null>
  >;
  supportsSessionWorkflow: (hostId: string) => boolean;
  assignWorkflow: (
    session: Session,
    workflow: Session['workflow'],
  ) => Promise<void>;
  composerAttachments: ReturnType<typeof useComposerAttachments>;
  fileReferences: ReturnType<typeof useFileReferences>;
  setDrafts: Dispatch<SetStateAction<Record<string, string>>>;
  newThreadAttachmentKey: string;
  setSelectedSkills: Dispatch<
    SetStateAction<Record<string, SelectedSkill | null>>
  >;
  select: (id: string, targetId?: string) => void;
  deliver: (
    target: Session,
    text: string,
    skill: SelectedSkill | null,
    onAcknowledge: () => void,
    queued?: boolean,
    selection?: ModelSelection | null,
    mode?: SessionMode | null,
    attachments?: readonly MessageAttachment[],
    codeComments?: readonly CodeComment[],
  ) => Promise<void>;
};

export function useSessionStart({
  threadSetup,
  draftVersions,
  newThreadDraftKey,
  newThreadReferenceKey,
  threadRequest,
  sendingRef,
  store,
  navigationVersion,
  creationGroup,
  pendingCreation,
  computerAutonomy,
  setCreationGroup,
  supportsSessionWorkflow,
  assignWorkflow,
  composerAttachments,
  fileReferences,
  setDrafts,
  newThreadAttachmentKey,
  setSelectedSkills,
  select,
  deliver,
}: UseSessionStartInput) {
  const startThread = async (
    input: CreateSessionInput,
    text: string,
    skill: SelectedSkill | null,
    attachments: MessageAttachment[],
    references: FileReference[],
  ) => {
    const hostId = threadSetup.hostId;
    const draftVersion = draftVersions.current[newThreadDraftKey] ?? 0;
    const referenceVersion = draftVersions.current[newThreadReferenceKey] ?? 0;
    const expanded = expandReferences(text, references, 0);
    if (threadRequest.current || sendingRef.current)
      throw new Error('Another thread is still starting.');
    if (!store.hostReady(hostId))
      throw new Error('Connect this computer before starting a thread.');
    threadRequest.current = true;
    const origin = navigationVersion.current;
    const group =
      creationGroup?.hostId === hostId && store.supportsGroups(hostId)
        ? store.groups(hostId).find(item => item.id === creationGroup.groupId)
        : undefined;
    try {
      const fingerprint = JSON.stringify([
        origin,
        hostId,
        input,
        text,
        skill?.id,
        skill?.contentHash,
        attachments,
        references,
      ]);
      if (pendingCreation.current?.fingerprint !== fingerprint)
        pendingCreation.current = {
          fingerprint,
          requestId: crypto.randomUUID(),
        };
      const autonomyLevel =
        computerAutonomy.view(hostId)?.autonomy.level ?? 'ask';
      const session = await desktopApi(hostId).createSession({
        ...input,
        ...(autonomyLevel !== 'ask' &&
        !group?.defaults.mode &&
        !readNewSessionDefaults().mode &&
        input.mode === autonomyTargetModes.auto[input.provider ?? 'Claude Code']
          ? { modeFromAutonomy: true }
          : {}),
        ...(group ? { groupId: group.id } : {}),
        requestId: pendingCreation.current.requestId,
      });
      pendingCreation.current = null;
      store.merge([session]);
      setCreationGroup(null);
      const workflow = group?.defaults.workflow;
      if (workflow && supportsSessionWorkflow(hostId))
        await assignWorkflow(session, workflow);
      const key = entityKey(session);
      draftVersions.current[key] = (draftVersions.current[key] ?? 0) + 1;
      const version = draftVersions.current[key];
      composerAttachments.restore(key, attachments);
      fileReferences(key).onChange(references);
      if ((draftVersions.current[newThreadDraftKey] ?? 0) === draftVersion) {
        setDrafts(previous => ({ ...previous, [newThreadDraftKey]: '' }));
      }
      composerAttachments.clear(newThreadAttachmentKey, attachments);
      if (
        (draftVersions.current[newThreadReferenceKey] ?? 0) === referenceVersion
      )
        fileReferences(newThreadReferenceKey).onChange([]);
      setDrafts(previous => ({ ...previous, [key]: text }));
      setSelectedSkills(previous => ({ ...previous, [key]: skill }));
      if (navigationVersion.current === origin) select(key);
      await deliver(
        session,
        expanded.text,
        skill,
        () => {
          composerAttachments.clear(key, attachments);
          if ((draftVersions.current[key] ?? 0) === version) {
            fileReferences(key).onChange([]);
            setDrafts(previous => ({ ...previous, [key]: '' }));
            setSelectedSkills(previous => ({ ...previous, [key]: null }));
          }
        },
        !!session.worktree &&
          supportsWorktreeRecipes(
            store.computers.find(computer => computer.id === hostId),
          ),
        null,
        null,
        attachments.map(item =>
          item.offset == null
            ? item
            : { ...item, offset: expanded.offset(item.offset) },
        ),
      );
    } finally {
      threadRequest.current = false;
    }
  };
  const startWorkflowTask = async (
    input: StartWorkflowTaskInput,
  ): Promise<'opened' | 'started'> => {
    const hostId = threadSetup.hostId;
    if (threadRequest.current || sendingRef.current)
      throw new Error('Another thread is still starting.');
    if (!store.hostReady(hostId))
      throw new Error('Connect this computer before starting a task.');
    threadRequest.current = true;
    const origin = navigationVersion.current;
    let run: Awaited<ReturnType<typeof window.nesvo.workflows.startTask>>;
    try {
      run = await window.nesvo.workflows.startTask(hostId, input);
    } finally {
      threadRequest.current = false;
    }
    store.mergeWorkflowRuns([run]);
    if (!run.sessionId) return 'started';
    try {
      const history = await store.recover(hostId);
      const session = history.find(item => item.id === run.sessionId);
      if (!session || navigationVersion.current !== origin) return 'started';
      select(entityKey(session));
      return 'opened';
    } catch {
      return 'started';
    }
  };
  const threadBusyReason =
    store.loading || store.error ? 'Session history is still loading.' : '';
  const creationGroupName = creationGroup
    ? store
        .groups(creationGroup.hostId)
        .find(group => group.id === creationGroup.groupId)?.name
    : undefined;
  return {
    startThread,
    startWorkflowTask,
    threadBusyReason,
    creationGroupName,
  };
}
