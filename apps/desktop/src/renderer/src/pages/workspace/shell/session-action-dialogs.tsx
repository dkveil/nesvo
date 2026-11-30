import type {
  ConversationIdentity,
  DesktopSession as Session,
  ForkSessionInput,
  PromptSkill,
} from '@nesvo/contracts';
import { HistorySearchDialog } from '@/features/search-history';
import { ImportConversation } from '@/features/import-conversation';
import { SessionCleanup } from '@/features/clean-up-sessions';
import { SessionDeletion } from '@/features/delete-session';
import { RenameSessionDialog } from '@/features/rename-session';
import { MoveToGroupDialog } from '@/widgets/session-sidebar/move-to-group-dialog';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { TerminalCommandDialog } from '@/features/session-terminal';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { ForkWorktreeDialog } from '@/features/session-worktree/fork-worktree';
import { StatusMessage } from '@/shared/ui/status-message';
import type { useHousekeeping } from './use-housekeeping';
import { desktopApi } from '../model/use-sessions';
import { CompactInstructionsDialog } from '@/features/conversation-context/compact-instructions-dialog';
import { ResumeSessionDialog } from '@/features/resume-session/resume-session-dialog';
import { ResumeSessionsDialog } from '@/features/resume-session/resume-sessions-dialog';
import { FinishAfterMergeDialog } from '@/features/merged-worktree-cleanup/finish-after-merge-dialog';
import type { Dispatch, SetStateAction } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import type { ResumeCandidate } from '@/features/resume-session/resume-candidates';
import type { useHousekeepingActions } from './use-session-actions';

type SessionActionDialogsProps = {
  forkTarget: Session | null;
  forkSession: (
    target: Session,
    worktree?: ForkSessionInput['worktree'],
  ) => Promise<void>;
  setForkTarget: Dispatch<SetStateAction<Session | null>>;
  resumeTarget: { session: Session; messageId: string } | null;
  resumeError: string;
  resumeSession: (
    target: Session,
    messageId: string,
    text: string,
    promptSkill?: PromptSkill,
  ) => Promise<boolean>;
  store: WorkspaceStore;
  setResumeTarget: Dispatch<
    SetStateAction<{
      session: Session;
      messageId: string;
    } | null>
  >;
  setRestartError: Dispatch<SetStateAction<string>>;
  setRestartTarget: Dispatch<SetStateAction<Session | null>>;
  restartTarget: Session | null;
  restartSession: (target: Session) => Promise<boolean>;
  restartError: string;
  terminalCommand: {
    session: Session;
    command: string;
  } | null;
  setTerminalCommand: Dispatch<
    SetStateAction<{
      session: Session;
      command: string;
    } | null>
  >;
  terminalCommandError: string;
  handOffToTerminal: () => Promise<boolean>;
  renameTarget: Session | null;
  setRenameTarget: Dispatch<SetStateAction<Session | null>>;
  housekeeping: ReturnType<typeof useHousekeeping>;
  moveTarget: Session | null;
  setMoveTarget: Dispatch<SetStateAction<Session | null>>;
  bulkResumeOpen: boolean;
  setBulkResumeOpen: Dispatch<SetStateAction<boolean>>;
  bulkResumeCandidates: ResumeCandidate[];
  resumeFromList: (
    target: Session,
    messageId: string,
    text: string,
    promptSkill?: PromptSkill,
  ) => Promise<string | null>;
  cleanupOpen: boolean;
  setCleanupOpen: Dispatch<SetStateAction<boolean>>;
  cleanupBusyKeys: Set<string>;
  mergedCleanup: ReturnType<typeof useHousekeepingActions>['mergedCleanup'];
  mergeTarget: Session | null;
  latestSession: (target: Session) => Session;
  setMergeTarget: Dispatch<SetStateAction<Session | null>>;
  deleteTarget: Session | null;
  setDeleteTarget: Dispatch<SetStateAction<Session | null>>;
  compactTarget: Session | null;
  compactError: string;
  compactSession: (target: Session, instructions?: string) => Promise<boolean>;
  setCompactTarget: Dispatch<SetStateAction<Session | null>>;
  historySearch: {
    query: string;
    returnFocus: HTMLElement | null;
  } | null;
  setHistorySearch: Dispatch<
    SetStateAction<{
      query: string;
      returnFocus: HTMLElement | null;
    } | null>
  >;
  guardEditor: (proceed: () => void) => void;
  selectNow: (id: string, targetId?: string) => void;
  setMessageTarget: Dispatch<SetStateAction<{ id: string } | null>>;
  setTranscriptImport: Dispatch<
    SetStateAction<{
      hostId: string;
      conversation: ConversationIdentity;
    } | null>
  >;
  transcriptImport: {
    hostId: string;
    conversation: ConversationIdentity;
  } | null;
  profilesFor: (hostId: string) => {
    provider: 'Claude Code' | 'Codex';
    label: string;
    configDirectory: string;
    id: string;
  }[];
  select: (id: string, targetId?: string) => void;
};

export function SessionActionDialogs({
  forkTarget,
  forkSession,
  setForkTarget,
  resumeTarget,
  resumeError,
  resumeSession,
  store,
  setResumeTarget,
  setRestartError,
  setRestartTarget,
  restartTarget,
  restartSession,
  restartError,
  terminalCommand,
  setTerminalCommand,
  terminalCommandError,
  handOffToTerminal,
  renameTarget,
  setRenameTarget,
  housekeeping,
  moveTarget,
  setMoveTarget,
  bulkResumeOpen,
  setBulkResumeOpen,
  bulkResumeCandidates,
  resumeFromList,
  cleanupOpen,
  setCleanupOpen,
  cleanupBusyKeys,
  mergedCleanup,
  mergeTarget,
  latestSession,
  setMergeTarget,
  deleteTarget,
  setDeleteTarget,
  compactTarget,
  compactError,
  compactSession,
  setCompactTarget,
  historySearch,
  setHistorySearch,
  guardEditor,
  selectNow,
  setMessageTarget,
  setTranscriptImport,
  transcriptImport,
  profilesFor,
  select,
}: SessionActionDialogsProps) {
  return (
    <>
      {' '}
      {forkTarget && (
        <ForkWorktreeDialog
          key={entityKey(forkTarget)}
          title={forkTarget.title}
          onFork={worktree => forkSession(forkTarget, worktree)}
          onClose={() => setForkTarget(null)}
        />
      )}
      {resumeTarget && (
        <ResumeSessionDialog
          key={`${entityKey(resumeTarget.session)}/${resumeTarget.messageId}`}
          session={resumeTarget.session}
          error={resumeError}
          onResume={(text, skill) =>
            resumeSession(
              store.sessions.find(
                session =>
                  entityKey(session) === entityKey(resumeTarget.session),
              ) ?? resumeTarget.session,
              resumeTarget.messageId,
              text,
              skill,
            )
          }
          onRestart={() => {
            const target = resumeTarget.session;
            setResumeTarget(null);
            setRestartError('');
            setRestartTarget(target);
          }}
          onClose={() => setResumeTarget(null)}
        />
      )}
      <ConfirmDialog
        open={!!restartTarget}
        onOpenChange={open => {
          if (!open) setRestartTarget(null);
        }}
        title="Restart session?"
        description={`Your next message in “${restartTarget?.title ?? ''}” starts a fresh ${restartTarget?.provider ?? 'provider'} conversation without the earlier context. The history, folder and permission mode stay in this session.`}
        confirmLabel="Restart session"
        pendingLabel="Restarting…"
        tone="default"
        onConfirm={() => (restartTarget ? restartSession(restartTarget) : true)}
      >
        {restartError && (
          <StatusMessage tone="error">{restartError}</StatusMessage>
        )}
      </ConfirmDialog>
      <TerminalCommandDialog
        open={!!terminalCommand}
        onOpenChange={open => {
          if (!open) setTerminalCommand(null);
        }}
        computerName={
          store.computers.find(
            computer => computer.id === terminalCommand?.session.hostId,
          )?.name ?? 'that computer'
        }
        command={terminalCommand?.command ?? ''}
        error={terminalCommandError}
        onConfirm={handOffToTerminal}
      />
      <RenameSessionDialog
        session={renameTarget}
        onClose={() => setRenameTarget(null)}
        onRename={housekeeping.renameSession}
      />
      <MoveToGroupDialog
        key={moveTarget ? entityKey(moveTarget) : 'closed'}
        open={!!moveTarget}
        onOpenChange={open => {
          if (!open) setMoveTarget(null);
        }}
        title={`Move “${moveTarget?.title ?? ''}” to`}
        groups={moveTarget ? store.groups(moveTarget.hostId) : []}
        currentId={moveTarget?.groupId ?? null}
        rootLabel="Ungrouped"
        isAllowed={() => true}
        onMove={groupId => {
          if (moveTarget) void housekeeping.moveSession(moveTarget, groupId, 0);
        }}
        onCreate={name => {
          const target = moveTarget;
          if (!target) return;
          void housekeeping
            .createGroup(target.hostId, null, name)
            .then(groupId => {
              if (groupId) void housekeeping.moveSession(target, groupId, 0);
            });
        }}
      />
      <ResumeSessionsDialog
        open={bulkResumeOpen}
        onOpenChange={setBulkResumeOpen}
        candidates={bulkResumeCandidates}
        computers={store.computers}
        resume={resumeFromList}
      />
      <SessionCleanup
        open={cleanupOpen}
        onOpenChange={setCleanupOpen}
        sessions={store.sessions}
        computers={store.computers}
        busyKeys={cleanupBusyKeys}
        isEligibleHost={hostId =>
          housekeeping.supports(hostId) && store.hostReady(hostId)
        }
        setArchived={housekeeping.setArchived}
        merged={mergedCleanup.candidates.length > 0 ? mergedCleanup : undefined}
      />
      {mergeTarget && (
        <FinishAfterMergeDialog
          key={entityKey(mergeTarget)}
          session={latestSession(mergeTarget)}
          api={desktopApi(mergeTarget.hostId)}
          onClose={() => setMergeTarget(null)}
        />
      )}
      {window.nesvo && (
        <SessionDeletion
          target={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          api={desktopApi}
          onDeleted={deletion =>
            store.remove(deletion.hostId, deletion.sessionIds)
          }
          onRestored={session => store.merge([session])}
        />
      )}
      {compactTarget && (
        <CompactInstructionsDialog
          key={entityKey(compactTarget)}
          title={compactTarget.title}
          error={compactError}
          onCompact={instructions =>
            compactSession(compactTarget, instructions)
          }
          onClose={() => setCompactTarget(null)}
        />
      )}
      {historySearch && (
        <HistorySearchDialog
          api={window.nesvo}
          computers={store.computers}
          initialQuery={historySearch.query}
          returnFocus={historySearch.returnFocus}
          onClose={() => setHistorySearch(null)}
          onOpenResult={(hostId, result) => {
            setHistorySearch(null);
            guardEditor(() => {
              selectNow(hostKey(result.sessionId, hostId));
              if (result.messageId) setMessageTarget({ id: result.messageId });
            });
          }}
          onOpenTranscript={(hostId, { provider, providerSessionId }) => {
            setHistorySearch(null);
            setTranscriptImport({
              hostId,
              conversation: { provider, providerSessionId },
            });
          }}
        />
      )}
      {transcriptImport && (
        <ImportConversation
          key={[
            transcriptImport.hostId,
            transcriptImport.conversation.provider,
            transcriptImport.conversation.providerSessionId,
          ].join(':')}
          open
          onOpenChange={open => {
            if (!open) setTranscriptImport(null);
          }}
          computer={store.computers.find(
            computer => computer.id === transcriptImport.hostId,
          )}
          profiles={profilesFor(transcriptImport.hostId)}
          api={desktopApi(transcriptImport.hostId)}
          initialSelection={transcriptImport.conversation}
          onAdopted={session => {
            store.merge([session]);
            guardEditor(() => select(entityKey(session)));
          }}
        />
      )}
    </>
  );
}
