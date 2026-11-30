import { entityKey } from '@/shared/lib/host-key';
import type { Session } from '@/entities/session';
import { AppErrorBoundary } from '@/app-error-boundary';
import { SessionCleanup } from '@/features/clean-up-sessions';
import { ImportConversation } from '@/features/import-conversation';
import { ManagerImportPicker } from '@/features/import-manager';
import { ManageComputers } from '@/features/manage-computers';
import { RenameSessionDialog } from '@/features/rename-session';
import { ResumeSessionDialog } from '@/features/resume-session/resume-session-dialog';
import { MoveToGroupDialog } from '@/widgets/session-sidebar/move-to-group-dialog';
import { blocked, type Scenario, type ScenarioContext } from '../scenario';
import {
  localComputer,
  REMOTE_HOST_ID,
  sshComputer,
} from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { buildGroup } from '../fixtures/housekeeping';
import { stubApi } from '../fixtures/stub-api';
import { press, typeInto, waitFor } from '../scenario-play';
import { CardHarness } from './card-harness';
import { DeletionHarness } from './deletion-harness';
import { DialogHarness } from './dialog-harness';
import { PaletteHarness } from './palette-harness';
import { ResumeListHarness } from './resume-list-harness';
import { SidebarHarness } from './sidebar-harness';
import {
  finishedSession,
  runningSession,
  sessionWithStatus,
  sidebarFactory,
} from './sidebar-sessions';
import { ThrowingChild } from './throwing-child';

const noop = () => undefined;

const staleSessions = (context: ScenarioContext, namespace: number) => {
  const factory = sidebarFactory(context, namespace);
  return [12, 20, 35, 60].map((days, index) =>
    factory.session({
      title: `Old investigation ${index + 1}`,
      createdAt: context.clock.daysAgo(days + 1),
      updatedAt: context.clock.daysAgo(days),
      messages: factory.exchange('Look into the cache.', 'Done.', {
        minutesAgo: days * 1440,
      }),
    }),
  );
};

const confirmDialog = async () => {
  const confirm = await waitFor(() =>
    [
      ...document.querySelectorAll<HTMLButtonElement>(
        '[role="alertdialog"] button',
      ),
    ].find(button => /^Delete/.test(button.textContent ?? '')),
  );
  press(confirm);
};

export const dialogScenarios: Scenario[] = [
  {
    id: 'SL-45a',
    name: 'Command palette: all commands',
    overlay: true,
    render: context => <PaletteHarness context={context} mode="all" />,
  },
  {
    id: 'SL-45b',
    name: 'Command palette: sessions',
    overlay: true,
    render: context => <PaletteHarness context={context} mode="sessions" />,
  },
  {
    id: 'SL-45c',
    name: 'Command palette: no match',
    overlay: true,
    render: context => <PaletteHarness context={context} mode="all" />,
    play: async () => {
      typeInto(
        await waitFor(() =>
          [...document.querySelectorAll('[role="dialog"] input')].at(-1),
        ),
        'kubernetes',
      );
    },
  },
  {
    id: 'GA-21',
    name: 'Palette: jump to next session that needs you, none waiting',
    overlay: true,
    render: context => (
      <PaletteHarness context={context} mode="all" needsMeCount={0} />
    ),
  },
  {
    id: 'SL-46a',
    name: 'Clean-up dialog with inactive sessions selected',
    overlay: true,
    render: context => {
      const sessions = staleSessions(context, 346);
      return (
        <DialogHarness
          render={close => (
            <SessionCleanup
              open
              onOpenChange={open => {
                if (!open) close();
              }}
              sessions={sessions}
              computers={[localComputer()]}
              busyKeys={new Set()}
              isEligibleHost={() => true}
              setArchived={async () => true}
            />
          )}
        />
      );
    },
  },
  {
    id: 'SL-46b',
    name: 'Clean-up dialog with nothing to clean up',
    overlay: true,
    render: context => (
      <DialogHarness
        render={close => (
          <SessionCleanup
            open
            onOpenChange={open => {
              if (!open) close();
            }}
            sessions={[finishedSession(sidebarFactory(context, 348), 'Recent')]}
            computers={[localComputer()]}
            busyKeys={new Set()}
            isEligibleHost={() => true}
            setArchived={async () => true}
          />
        )}
      />
    ),
  },
  {
    id: 'SL-46c',
    name: 'Clean-up dialog with merged worktrees tab',
    overlay: true,
    render: context => {
      const sessions = staleSessions(context, 349);
      return (
        <DialogHarness
          render={close => (
            <SessionCleanup
              open
              onOpenChange={open => {
                if (!open) close();
              }}
              sessions={sessions}
              computers={[localComputer()]}
              busyKeys={new Set([entityKey(sessions[0] as Session)])}
              isEligibleHost={() => true}
              setArchived={async () => true}
              merged={{
                candidates: sessions.slice(0, 2),
                read: () => new Promise(() => undefined),
                finish: () => new Promise(() => undefined),
              }}
            />
          )}
        />
      );
    },
  },
  {
    id: 'SL-47a',
    name: 'Delete confirmation',
    overlay: true,
    render: context => <DeletionHarness context={context} />,
  },
  {
    id: 'SL-47b',
    name: 'Delete failed',
    overlay: true,
    render: context => <DeletionHarness context={context} fails />,
    play: confirmDialog,
  },
  {
    id: 'SL-47c',
    name: 'Deleted with an Undo toast',
    overlay: true,
    render: context => <DeletionHarness context={context} />,
    play: confirmDialog,
  },
  {
    id: 'SL-48a',
    name: 'Rename dialog',
    overlay: true,
    render: context => {
      const session = finishedSession(
        sidebarFactory(context, 350),
        'Draft notes',
      );
      return (
        <DialogHarness
          render={close => (
            <RenameSessionDialog
              session={session}
              onClose={close}
              onRename={async () => undefined}
            />
          )}
        />
      );
    },
  },
  {
    id: 'SL-48b',
    name: 'Rename dialog with an empty name',
    overlay: true,
    render: context => {
      const session = finishedSession(
        sidebarFactory(context, 352),
        'Draft notes',
      );
      return (
        <DialogHarness
          render={close => (
            <RenameSessionDialog
              session={session}
              onClose={close}
              onRename={async () => undefined}
            />
          )}
        />
      );
    },
    play: async () => {
      typeInto(
        await waitFor(() =>
          [...document.querySelectorAll('[role="dialog"] input')].at(-1),
        ),
        '',
      );
    },
  },
  {
    id: 'SL-48c',
    name: 'Move to group with a create option',
    overlay: true,
    render: context => {
      const groups = ['Frontend', 'Backend', 'Release'].map((name, index) =>
        buildGroup({
          clock: context.clock,
          id: sidebarFactory(context, 353 + index).id(),
          name,
          order: index,
        }),
      );
      return (
        <DialogHarness
          render={close => (
            <MoveToGroupDialog
              open
              onOpenChange={open => {
                if (!open) close();
              }}
              title="Move “Draft notes” to"
              groups={groups}
              currentId={groups[0]?.id ?? null}
              rootLabel="Ungrouped"
              isAllowed={group => group.name !== 'Release'}
              onMove={noop}
              onCreate={noop}
            />
          )}
        />
      );
    },
  },
  {
    id: 'SL-49a',
    name: 'Computers settings: every connection status',
    width: 'chat',
    height: 760,
    render: () => (
      <div className="overflow-y-auto p-4">
        <ManageComputers
          computers={[
            localComputer(),
            sshComputer({ status: 'connecting' }),
            sshComputer({
              id: fixtureId(9001, 3),
              name: 'staging-vps',
              status: 'syncing',
            }),
            sshComputer({
              id: fixtureId(9001, 4),
              name: 'old-runner',
              status: 'incompatible',
              error: 'The host on this computer needs an update.',
            }),
            sshComputer({
              id: fixtureId(9001, 5),
              name: 'gpu-box',
              status: 'error',
              error: 'Host key verification failed.',
            }),
            sshComputer({
              id: fixtureId(9001, 6),
              name: 'laptop',
              status: 'disconnected',
            }),
          ]}
          defaultFolders={{
            folders: { local: 'C:/Users/dev/projects' },
            supported: () => true,
            save: async directory => directory,
          }}
          api={stubApi()}
        />
      </div>
    ),
  },
  {
    id: 'SL-49b',
    name: 'Computers step during onboarding',
    width: 'chat',
    height: 640,
    render: () => (
      <div className="overflow-y-auto p-4">
        <ManageComputers
          onboarding
          computers={[localComputer()]}
          defaultFolders={{
            folders: {},
            supported: () => true,
            save: async () => null,
          }}
          api={stubApi()}
        />
      </div>
    ),
  },
  {
    id: 'SL-50a',
    name: 'Import conversation: loading',
    overlay: true,
    render: () => (
      <DialogHarness
        render={close => (
          <ImportConversation
            open
            onOpenChange={open => {
              if (!open) close();
            }}
            computer={localComputer()}
            profiles={[]}
            api={stubApi()}
            onAdopted={noop}
          />
        )}
      />
    ),
  },
  {
    id: 'SL-50b',
    name: 'Import conversation: error',
    overlay: true,
    render: () => (
      <DialogHarness
        render={close => (
          <ImportConversation
            open
            onOpenChange={open => {
              if (!open) close();
            }}
            computer={localComputer()}
            profiles={[]}
            api={stubApi({}, 'reject')}
            onAdopted={noop}
          />
        )}
      />
    ),
  },
  {
    id: 'SL-50c',
    name: 'Import from another manager: loading and error',
    width: 'chat',
    render: () => (
      <div className="space-y-6 overflow-y-auto p-4">
        <ManagerImportPicker api={stubApi()} computer={localComputer()} />
        <ManagerImportPicker
          api={stubApi({}, 'reject')}
          computer={localComputer()}
        />
      </div>
    ),
  },
  {
    id: 'SL-51a',
    name: 'Session details dock: ready with sections',
    width: 'panel',
    height: 760,
    render: context => <CardHarness context={context} connection="ready" />,
  },
  {
    id: 'SL-51b',
    name: 'Session details dock: computer offline, detached checkout',
    width: 'panel',
    height: 760,
    render: context => (
      <CardHarness context={context} connection="unavailable" offline />
    ),
  },
  {
    id: 'SL-51c',
    name: 'Session details dock: connecting',
    width: 'panel',
    render: context => (
      <CardHarness context={context} connection="connecting" />
    ),
  },
  {
    id: 'SL-51d',
    name: 'Session details dock: no session',
    width: 'panel',
    render: context => (
      <CardHarness context={context} connection="ready" empty />
    ),
  },
  {
    id: 'SL-52',
    name: 'App error boundary',
    width: 'chat',
    render: () => (
      <AppErrorBoundary>
        <ThrowingChild />
      </AppErrorBoundary>
    ),
  },
  {
    id: 'GA-10a',
    name: 'Bulk resume: selected, restart-only row',
    overlay: true,
    render: context => <ResumeListHarness context={context} />,
  },
  {
    id: 'GA-10b',
    name: 'Bulk resume: no candidates',
    overlay: true,
    render: context => <ResumeListHarness context={context} empty />,
  },
  {
    id: 'GA-11a',
    name: 'Resume a single session',
    overlay: true,
    render: context => {
      const session = sessionWithStatus(
        sidebarFactory(context, 361),
        'Update dependencies',
        'failed',
        { error: 'Usage limit reached.' },
      );
      return (
        <DialogHarness
          render={close => (
            <ResumeSessionDialog
              session={session}
              error=""
              onResume={async () => true}
              onRestart={noop}
              onClose={close}
            />
          )}
        />
      );
    },
  },
  {
    id: 'GA-11b',
    name: 'Resume a session without a provider thread, with an error',
    overlay: true,
    render: context => {
      const session = sessionWithStatus(
        sidebarFactory(context, 362),
        'Lost provider thread',
        'failed',
        { providerSessionId: null, providerInitialized: false },
      );
      return (
        <DialogHarness
          render={close => (
            <ResumeSessionDialog
              session={session}
              error="The provider could not find the conversation."
              onResume={async () => false}
              onRestart={noop}
              onClose={close}
            />
          )}
        />
      );
    },
  },
  blocked(
    'GA-13',
    'History search results and transcript scope',
    'HistorySearchDialog calls window.nesvo directly for each computer (features/search-history/index.tsx:181, :186). Inject a search(hostId, query) function to gallery results, empty and error states.',
  ),
  blocked(
    'GA-19',
    'Automation busy banner and assistant dock launcher',
    'automationBusy is a closure over Workspace state (pages/workspace/operations/automations/automations-page.tsx:99) and the assistant dock is built from host state (pages/workspace/workflows/workflow-assistant-dock.tsx:185). Extract an AutomationBusyNotice({ session, stopping, onStop }) to render it with fixtures.',
  ),
  {
    id: 'SL-37b',
    name: 'All rows offline after the host stops',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 363);
      return (
        <SidebarHarness
          computers={[
            localComputer({ status: 'disconnected' }),
            sshComputer({ status: 'disconnected' }),
          ]}
          sessions={[
            runningSession(factory, 'Work may still be running'),
            finishedSession(factory, 'Earlier session'),
            finishedSession(factory, 'Remote work', { hostId: REMOTE_HOST_ID }),
          ]}
        />
      );
    },
  },
];
