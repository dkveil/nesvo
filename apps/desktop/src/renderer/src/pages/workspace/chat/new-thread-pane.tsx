import type {
  CreateSessionInput,
  MessageAttachment,
  StartWorkflowTaskInput,
} from '@nesvo/contracts';
import { NewThread, type ThreadSetup } from '@/features/new-thread';
import type { useDefaultSessionFolders } from '@/features/default-session-folder';
import { entityKey } from '@/shared/lib/host-key';
import type { SelectedSkill } from '@/features/select-skill';
import type { useGitBranch } from '@/features/git-branch/use-git-branch';
import type { SettingsPage } from '@/widgets/settings';
import { desktopApi } from '../model/use-sessions';
import type { FileReference } from '@/features/file-mentions/references';
import type { ComposerAttachments } from '@/features/attach-files/use-composer-attachments';
import { NewSessionSetupFinding } from '@/widgets/settings/setup-findings';
import type { Dispatch, SetStateAction } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type NewThreadPaneProps = {
  threadSetup: ThreadSetup;
  drafts: Record<string, string>;
  newThreadDraftKey: string;
  changeDraft: (id: string, value: string) => void;
  attachmentDraft: (key: string, hostId: string) => ComposerAttachments;
  newThreadAttachmentKey: string;
  referenceDraft: (key: string) => {
    onChange: (items: FileReference[]) => void;
    items: FileReference[];
  };
  newThreadReferenceKey: string;
  setThreadSetup: Dispatch<SetStateAction<ThreadSetup>>;
  store: WorkspaceStore;
  defaultFolders: ReturnType<typeof useDefaultSessionFolders>;
  profilesFor: (hostId: string) => {
    provider: 'Claude Code' | 'Codex';
    label: string;
    configDirectory: string;
    id: string;
  }[];
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  setAccountSettingsHostId: Dispatch<SetStateAction<string | undefined>>;
  setSetupReviewDirectory: Dispatch<SetStateAction<string | undefined>>;
  threadBusyReason: string;
  branch: ReturnType<typeof useGitBranch>;
  setCreationGroup: Dispatch<
    SetStateAction<{
      hostId: string;
      groupId: string;
    } | null>
  >;
  select: (id: string, targetId?: string) => void;
  startThread: (
    input: CreateSessionInput,
    text: string,
    skill: SelectedSkill | null,
    attachments: MessageAttachment[],
    references: FileReference[],
  ) => Promise<void>;
  startWorkflowTask: (
    input: StartWorkflowTaskInput,
  ) => Promise<'opened' | 'started'>;
};

export function NewThreadPane({
  threadSetup,
  drafts,
  newThreadDraftKey,
  changeDraft,
  attachmentDraft,
  newThreadAttachmentKey,
  referenceDraft,
  newThreadReferenceKey,
  setThreadSetup,
  store,
  defaultFolders,
  profilesFor,
  setSettingsPage,
  setAccountSettingsHostId,
  setSetupReviewDirectory,
  threadBusyReason,
  branch,
  setCreationGroup,
  select,
  startThread,
  startWorkflowTask,
}: NewThreadPaneProps) {
  return (
    <NewThread
      setup={threadSetup}
      draft={drafts[newThreadDraftKey] ?? ''}
      onDraft={value => changeDraft(newThreadDraftKey, value)}
      attachments={attachmentDraft(newThreadAttachmentKey, threadSetup.hostId)}
      references={referenceDraft(newThreadReferenceKey)}
      onSetupChange={setThreadSetup}
      computers={store.computers}
      defaultFolders={defaultFolders.folders}
      statuses={store.providerStates(threadSetup.hostId)}
      profiles={profilesFor(threadSetup.hostId)}
      onRefreshProvider={provider =>
        void store.refreshProvider(provider, threadSetup.hostId)
      }
      onOpenProviderSettings={() => {
        setAccountSettingsHostId(threadSetup.hostId);
        setSettingsPage('general');
      }}
      onManageComputers={() => setSettingsPage('computers')}
      setupSummary={
        <NewSessionSetupFinding
          computer={store.computers.find(
            computer => computer.id === threadSetup.hostId,
          )}
          directory={threadSetup.directory.trim()}
          onReview={() => {
            setAccountSettingsHostId(threadSetup.hostId);
            setSetupReviewDirectory(threadSetup.directory.trim());
            setSettingsPage('your-setup');
          }}
        />
      }
      busyReason={threadBusyReason}
      gitRepository={!!branch && branch.kind !== 'none'}
      hostApi={desktopApi(threadSetup.hostId)}
      onAdopted={session => {
        store.merge([session]);
        setCreationGroup(null);
        select(entityKey(session));
      }}
      onStart={startThread}
      onStartWorkflow={startWorkflowTask}
    />
  );
}
