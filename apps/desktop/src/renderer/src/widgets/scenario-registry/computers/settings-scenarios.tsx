import {
  autonomyOverrideSchema,
  type Computer,
  type DesktopApi,
} from '@nesvo/contracts';
import type { DefaultSessionFolders } from '@/features/default-session-folder';
import { AutonomyOverrideDialog } from '@/features/computer-autonomy/autonomy-override-dialog';
import { ManageComputers } from '@/features/manage-computers';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import { SettingsComputerSelect } from '@/pages/workspace/settings/settings-computer-select';
import WorkflowDefinitions from '@/widgets/workflow-definitions';
import type { Scenario, ScenarioContext } from '../scenario';
import {
  ALL_CAPABILITIES,
  localComputer,
  secondSshComputer,
  sshComputer,
} from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { buildOnboardingApi, failWith } from '../fixtures/onboarding-api';
import { stubWorkflowsApi } from '../fixtures/stub-api';
import { buildDefinitionCatalog } from '../fixtures/workflow-runs';
import { PreloadHarness } from '../onboarding/preload-harness';
import { pressText } from '../onboarding/onboarding-play';
import {
  byText,
  openMenu,
  press,
  pressKey,
  query,
  settle,
  typeInto,
  waitFor,
} from '../scenario-play';
import { DialogHarness } from '../session-list/dialog-harness';

const noop = () => undefined;

const overrideDialog = (
  props: Partial<Parameters<typeof AutonomyOverrideDialog>[0]> = {},
) => (
  <DialogHarness
    render={close => (
      <AutonomyOverrideDialog
        open
        editing={null}
        local
        sessions={[
          { id: 'session-1', label: 'Fix login form validation' },
          { id: 'session-2', label: 'Review the API contract' },
          { id: 'session-3', label: 'Draft the release notes' },
        ]}
        automations={[{ id: 'job-1', label: 'Nightly triage' }]}
        onOpenChange={open => {
          if (!open) close();
        }}
        onSave={noop}
        chooseDirectory={async () => 'C:/Users/dev/projects/atlas-web'}
        {...props}
      />
    )}
  />
);

const openSelect = async (id: string) => {
  openMenu(await waitFor(() => query(document, `#${id}`)));
  await settle();
};

const chooseOption = async (label: string) => {
  pressKey(
    await waitFor(() => byText(document, '[role="option"]', label)),
    'Enter',
  );
  await settle();
};

const offlineComputers = (): Computer[] => [
  localComputer(),
  sshComputer(),
  secondSshComputer({ status: 'disconnected' }),
  sshComputer({
    id: fixtureId(9001, 7),
    name: 'gpu-box',
    status: 'error',
    error: 'Host key verification failed.',
  }),
];

const remoteFolders = (
  save: DefaultSessionFolders['save'],
  supported = true,
): DefaultSessionFolders => ({
  folders: {},
  supported: () => supported,
  save,
});

const computersPage = (
  computer: Computer,
  defaultFolders: DefaultSessionFolders,
  api: DesktopApi = buildOnboardingApi(),
) => (
  <PreloadHarness api={api}>
    <div className="overflow-y-auto p-4">
      <ManageComputers
        computers={[localComputer(), computer]}
        defaultFolders={defaultFolders}
        api={api}
      />
    </div>
  </PreloadHarness>
);

const openRemoteFolder = (root: HTMLElement) =>
  pressText(
    root,
    'section[aria-label="Computer: build-vps"] button',
    'Default session folder',
  );

const storeWith = (computers: Computer[]) =>
  ({ computers }) satisfies Pick<WorkspaceStore, 'computers'> as WorkspaceStore;

export const overrideScenarios: Scenario[] = [
  {
    id: 'CP-10',
    name: 'Override dialog: project scope with a local folder chooser',
    overlay: true,
    render: () => overrideDialog(),
  },
  {
    id: 'CP-12',
    name: 'Override dialog: editing an existing override',
    overlay: true,
    render: context =>
      overrideDialog({
        editing: autonomyOverrideSchema.parse({
          id: fixtureId(9402, 1),
          scope: { kind: 'project', root: 'C:/Users/dev/projects/atlas-web' },
          category: null,
          level: 'auto',
          createdAt: context.clock.daysAgo(2),
        }),
      }),
  },
  {
    id: 'CP-13',
    name: 'Override dialog: choices list for a session',
    overlay: true,
    render: () => overrideDialog(),
    play: async () => {
      await openSelect('autonomy-scope');
      await chooseOption('Session');
      await openSelect('autonomy-target');
    },
  },
];

export const computerSettingsScenarios: Scenario[] = [
  {
    id: 'CP-17a',
    name: 'Default session folder: host does not support it',
    width: 'chat',
    height: 560,
    render: () =>
      computersPage(
        sshComputer({
          capabilities: ALL_CAPABILITIES.filter(
            item => item !== 'default-session-folder',
          ),
        }),
        remoteFolders(async directory => directory, false),
      ),
    play: openRemoteFolder,
  },
  {
    id: 'CP-17b',
    name: 'Default session folder: save error',
    width: 'chat',
    height: 560,
    render: () =>
      computersPage(
        sshComputer(),
        remoteFolders(failWith('The folder does not exist on build-vps.')),
      ),
    play: async root => {
      await openRemoteFolder(root);
      const input = await waitFor(() =>
        query(root, `#computer-default-folder-${sshComputer().id}`),
      );
      typeInto(input, '/home/nesvo/missing');
      await settle();
      press(
        input?.closest('form')?.querySelector('button[type="submit"]') ?? null,
      );
      await settle();
    },
  },
  {
    id: 'CP-19',
    name: 'Settings computer select with offline computers',
    width: 'panel',
    height: 320,
    render: () => (
      <div className="p-4">
        <SettingsComputerSelect
          store={storeWith(offlineComputers())}
          settingsHostId="local"
          setAccountSettingsHostId={noop}
        />
      </div>
    ),
    play: root =>
      openMenu(query(root, 'button[aria-label="Account computer"]')),
  },
  {
    id: 'CP-20',
    name: 'Workflows list: remote host picker',
    width: 'wide',
    height: 560,
    render: (context: ScenarioContext) => (
      <WorkflowDefinitions
        computers={offlineComputers()}
        hostId="local"
        directory="C:/Users/dev/projects/atlas-web"
        api={stubWorkflowsApi({
          listDefinitions: async () => buildDefinitionCatalog(context.clock),
        })}
        onFlows={noop}
        onCreate={noop}
      />
    ),
    play: () => openSelect('workflows-computer'),
  },
];
