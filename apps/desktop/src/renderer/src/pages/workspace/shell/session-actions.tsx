import {
  type DesktopSession as Session,
  isGroupableSession,
  terminalResume,
} from '@nesvo/contracts';
import {
  FileDown,
  FolderCheck,
  ListChecks,
  GitFork,
  GitMerge,
  SquareTerminal,
  Trash2,
} from 'lucide-react';
import {
  errorDetail,
  sessionMarkdown,
  sessionMarkdownFileName,
} from '@/entities/session';
import { entityKey } from '@/shared/lib/host-key';
import type { MenuAction } from '@/shared/ui/overflow-menu';
import { desktopApi } from '../model/use-sessions';
import { conversationActions } from '@/features/conversation-context/conversation-actions';
import type { Dispatch, SetStateAction } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type CreateSessionActionsInput = {
  managedSession: (session: Session) => boolean;
  supportsCompaction: (hostId: string) => boolean;
  supportsSessionFork: (hostId: string) => boolean;
  supportsResume: (hostId: string) => boolean;
  threadActionBusy: (session: Session) => boolean;
  openResume: (session: Session) => void;
  compactSession: (target: Session, instructions?: string) => Promise<boolean>;
  setCompactError: Dispatch<SetStateAction<string>>;
  setCompactTarget: Dispatch<SetStateAction<Session | null>>;
  setRestartError: Dispatch<SetStateAction<string>>;
  setRestartTarget: Dispatch<SetStateAction<Session | null>>;
  chooseFork: (target: Session) => Promise<void>;
  offersFinishAfterMerge: (session: Session) => boolean;
  setMergeTarget: Dispatch<SetStateAction<Session | null>>;
  terminalPending: string;
  store: Pick<WorkspaceStore, 'computers' | 'hostReady' | 'merge'>;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  setTerminalCommandError: Dispatch<SetStateAction<string>>;
  setTerminalCommand: Dispatch<
    SetStateAction<{
      session: Session;
      command: string;
    } | null>
  >;
  setTerminalPending: Dispatch<SetStateAction<string>>;
  setTerminalNames: Dispatch<SetStateAction<Record<string, string>>>;
  terminalCommand: {
    session: Session;
    command: string;
  } | null;
  setDeleteTarget: Dispatch<SetStateAction<Session | null>>;
  browsing: boolean;
  creating: boolean;
  selected: Session | undefined;
  selectedHostId: string;
  selectedKey: string;
  setFinishingWorktree: Dispatch<SetStateAction<boolean>>;
};

export function createSessionActions({
  managedSession,
  supportsCompaction,
  supportsSessionFork,
  supportsResume,
  threadActionBusy,
  openResume,
  compactSession,
  setCompactError,
  setCompactTarget,
  setRestartError,
  setRestartTarget,
  chooseFork,
  offersFinishAfterMerge,
  setMergeTarget,
  terminalPending,
  store,
  setErrors,
  setTerminalCommandError,
  setTerminalCommand,
  setTerminalPending,
  setTerminalNames,
  terminalCommand,
  setDeleteTarget,
  browsing,
  creating,
  selected,
  selectedHostId,
  selectedKey,
  setFinishingWorktree,
}: CreateSessionActionsInput) {
  const sessionConversationActions = (session: Session) =>
    !window.nesvo || managedSession(session)
      ? []
      : conversationActions({
          session,
          canCompact: supportsCompaction(session.hostId),
          canRestart: supportsSessionFork(session.hostId),
          canResume: supportsResume(session.hostId),
          busy: threadActionBusy(session),
          onResume: () => openResume(session),
          onCompact: () => void compactSession(session),
          onCompactWithInstructions: () => {
            setCompactError('');
            setCompactTarget(session);
          },
          onRestart: () => {
            setRestartError('');
            setRestartTarget(session);
          },
        });
  const threadActions = (session: Session): MenuAction[] => {
    if (!window.nesvo || managedSession(session)) return [];
    const conversation = sessionConversationActions(session).map(action => ({
      label: action.label,
      icon: action.icon,
      disabled: action.disabled,
      onSelect: action.run,
    }));
    return [
      ...(supportsSessionFork(session.hostId)
        ? [
            {
              label: 'Fork session',
              icon: <GitFork />,
              disabled:
                threadActionBusy(session) || !session.providerInitialized,
              onSelect: () => void chooseFork(session),
            },
          ]
        : []),
      ...conversation,
      ...(offersFinishAfterMerge(session)
        ? [
            {
              label: 'Finish after merge…',
              icon: <GitMerge />,
              disabled: threadActionBusy(session),
              onSelect: () => setMergeTarget(session),
            },
          ]
        : []),
    ];
  };
  const terminalResumeOf = (session: Session) =>
    terminalResume(
      session.provider,
      session.providerSessionId,
      session.directory,
    );
  const canOpenInTerminal = (session: Session) =>
    !!window.nesvo &&
    session.role !== 'worker' &&
    !session.workflowStepId &&
    !session.externalAttachment &&
    !terminalPending &&
    store.hostReady(session.hostId) &&
    session.status !== 'running' &&
    session.status !== 'stopping' &&
    !!terminalResumeOf(session) &&
    !!store.computers
      .find(computer => computer.id === session.hostId)
      ?.capabilities.includes('terminal-handoff');
  const showSessionError = (session: Session, message: string) =>
    setErrors(previous => ({ ...previous, [entityKey(session)]: message }));
  const openInTerminal = async (session: Session) => {
    const resume = terminalResumeOf(session);
    if (!resume) return;
    if (session.hostId !== 'local') {
      setTerminalCommandError('');
      setTerminalCommand({ session, command: resume.commandLine });
      return;
    }
    const key = entityKey(session);
    setTerminalPending(key);
    showSessionError(session, '');
    try {
      const opened = await window.nesvo.openSessionInTerminal(
        { sessionId: session.id },
        session.hostId,
      );
      store.merge([opened.session]);
      setTerminalNames(previous => ({ ...previous, [key]: opened.terminal }));
    } catch (error) {
      showSessionError(
        session,
        `The terminal could not be opened. ${errorDetail(error)}`,
      );
    } finally {
      setTerminalPending('');
    }
  };
  const handOffToTerminal = async () => {
    if (!terminalCommand) return true;
    const { session, command } = terminalCommand;
    setTerminalCommandError('');
    try {
      await navigator.clipboard.writeText(command);
      store.merge([
        await desktopApi(session.hostId).setSessionTerminal({
          sessionId: session.id,
          attached: true,
        }),
      ]);
      return true;
    } catch (error) {
      setTerminalCommandError(errorDetail(error));
      return false;
    }
  };
  const returnFromTerminal = async (session: Session) => {
    const key = entityKey(session);
    setTerminalPending(key);
    showSessionError(session, '');
    try {
      store.merge([
        await desktopApi(session.hostId).setSessionTerminal({
          sessionId: session.id,
          attached: false,
        }),
      ]);
    } catch (error) {
      showSessionError(
        session,
        `The session could not return to Nesvo. ${errorDetail(error)}`,
      );
    } finally {
      setTerminalPending('');
    }
  };
  const terminalAction = (session: Session): MenuAction[] =>
    !window.nesvo ||
    session.role === 'worker' ||
    session.workflowStepId ||
    !store.computers
      .find(computer => computer.id === session.hostId)
      ?.capabilities.includes('terminal-handoff')
      ? []
      : [
          {
            label:
              session.hostId === 'local'
                ? 'Open in terminal'
                : 'Open in terminal…',
            icon: <SquareTerminal />,
            disabled: !canOpenInTerminal(session),
            onSelect: () => void openInTerminal(session),
          },
        ];
  const exportAction = (session: Session): MenuAction => ({
    label: 'Export as Markdown…',
    icon: <FileDown />,
    disabled: !window.nesvo,
    onSelect: () =>
      void window.nesvo
        .saveTextFile({
          defaultName: sessionMarkdownFileName(session),
          content: sessionMarkdown(session),
        })
        .catch((error: unknown) =>
          setErrors(previous => ({
            ...previous,
            [entityKey(session)]:
              `The session could not be exported. ${errorDetail(error)}`,
          })),
        ),
  });
  const supportsDelete = (hostId: string) =>
    !!store.computers
      .find(computer => computer.id === hostId)
      ?.capabilities.includes('session-delete');
  const deleteAction = (session: Session): MenuAction | null =>
    window.nesvo &&
    supportsDelete(session.hostId) &&
    isGroupableSession(session) &&
    !session.workflowRunId
      ? {
          label: 'Delete…',
          icon: <Trash2 />,
          destructive: true,
          disabled:
            !store.hostReady(session.hostId) ||
            session.status === 'running' ||
            session.status === 'stopping',
          onSelect: () => setDeleteTarget(session),
        }
      : null;
  const headerThreadActions =
    !browsing && !creating && selected
      ? [
          ...threadActions(selected),
          {
            label: selected.reviewEveryResult
              ? 'Stop reviewing every result'
              : 'Review every result',
            icon: <ListChecks />,
            disabled:
              !store.hostReady(selectedHostId) ||
              selected.status === 'running' ||
              selected.status === 'stopping',
            onSelect: () =>
              void desktopApi(selectedHostId)
                .assignSessionWorkflow({
                  sessionId: selected.id,
                  reviewEveryResult: !selected.reviewEveryResult,
                })
                .then(session => store.merge([session]))
                .catch(error =>
                  setErrors(previous => ({
                    ...previous,
                    [selectedKey]: errorDetail(error),
                  })),
                ),
          },
          ...terminalAction(selected),
          exportAction(selected),
        ]
      : [];
  const finishWorktreeAvailable =
    !browsing &&
    !creating &&
    !!selected?.worktree &&
    !selected.worktree.workerTargetBranch &&
    !!window.nesvo;
  const headerOwnActions: MenuAction[] = [
    ...headerThreadActions,
    ...(finishWorktreeAvailable
      ? [
          ...(headerThreadActions.length ? ['separator' as const] : []),
          {
            label: 'Finish worktree…',
            icon: <FolderCheck />,
            onSelect: () => setFinishingWorktree(true),
          },
        ]
      : []),
  ];
  const headerDelete =
    !browsing && !creating && selected ? deleteAction(selected) : null;
  const headerActions: MenuAction[] = headerDelete
    ? [
        ...headerOwnActions,
        ...(headerOwnActions.length ? ['separator' as const] : []),
        headerDelete,
      ]
    : headerOwnActions;
  return {
    sessionConversationActions,
    threadActions,
    canOpenInTerminal,
    openInTerminal,
    handOffToTerminal,
    returnFromTerminal,
    exportAction,
    deleteAction,
    headerActions,
  };
}
