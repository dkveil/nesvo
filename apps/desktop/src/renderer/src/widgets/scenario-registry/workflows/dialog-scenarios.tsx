import type {
  Computer,
  SaveWorkflowImportInput,
  SharedWorkflowLink,
  WorkflowImportOffer,
  WorkflowImportResult,
  WorkflowSharePrepared,
} from '@nesvo/contracts';
import { ImportWorkflowDialog } from '@/features/import-workflow';
import { NewWorkflowDialog } from '@/features/new-workflow/new-workflow-dialog';
import { ShareWorkflowDialog } from '@/features/share-workflow';
import { LeaveWorkflowEditorDialog } from '@/pages/workspace/workflows/workflow-dialogs';
import type { Scenario, ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { buildProviderStates } from '../fixtures/provider-states';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import {
  press,
  query,
  queryAll,
  settle,
  typeInto,
  waitFor,
} from '../scenario-play';
import { listContext } from './assistant-fixtures';
import { AssistantHarness, EditorAssistantDock } from './assistant-harness';
import { loaded } from './catalog-sources';
import { DefinitionsHarness } from './definitions-harness';
import { EditorHarness } from './editor-harness';
import { pressButton } from './editor-play';
import {
  importOffer,
  importResult,
  refusedOffer,
  sharedLink,
  sharePrepared,
} from './sharing-fixtures';
import { buildCatalog } from './workflow-catalog';

const noop = () => undefined;
const never = <T,>() => new Promise<T>(() => undefined);

const dialog = (
  id: string,
  name: string,
  render: Scenario['render'],
  play?: Scenario['play'],
): Scenario => ({
  id,
  name,
  overlay: true,
  render,
  ...(play ? { play } : {}),
});

type NewWorkflowInput = {
  directory?: string;
  computers?: Computer[];
  existingNames?: () => Promise<string[]>;
};

const newWorkflow = ({
  directory = PROJECT_DIRECTORY,
  computers = [localComputer()],
  existingNames = async () => ['standard'],
}: NewWorkflowInput = {}) => (
  <NewWorkflowDialog
    hostId="local"
    directory={directory}
    computers={computers}
    existingNames={existingNames}
    onManageComputers={noop}
    onCreate={async () => undefined}
    onClose={noop}
  />
);

const nameInput = () =>
  waitFor(() => query(document, '[role="dialog"] input[id$="-name"]'));

const submitNew = (name: string) => async () => {
  typeInto(await nameInput(), name);
  await settle();
  await pressButton(document.body, 'Create');
};

type ImportApi = (
  input: SaveWorkflowImportInput,
) => Promise<WorkflowImportResult>;

const importDialog = (
  offer: WorkflowImportOffer,
  importWorkflow: ImportApi,
) => (
  <ImportWorkflowDialog
    offer={offer}
    folders={[PROJECT_DIRECTORY]}
    api={{
      importWorkflow,
      pickFolder: async () => null,
      dismissImport: async () => undefined,
    }}
    onClose={noop}
    onImported={noop}
  />
);

const importing = (
  id: string,
  name: string,
  importWorkflow: ImportApi,
  play?: Scenario['play'],
) =>
  dialog(
    id,
    name,
    context => importDialog(importOffer(context.clock), importWorkflow),
    play,
  );

const checked =
  (result: WorkflowImportResult): ImportApi =>
  async () =>
    result;

const saving =
  (outcome: WorkflowImportResult): ImportApi =>
  async input =>
    input.write ? outcome : importResult();

const scrollToEnd = async () => {
  await waitFor(() =>
    query(document, '[role="dialog"] [aria-label="Shared steps"]'),
  );
  await settle();
  queryAll(
    document,
    '[role="dialog"] [data-slot="panel-body"], [role="dialog"]',
  )
    .at(-1)
    ?.scrollTo({ top: 99_999 });
  for (const element of queryAll(document, '[role="dialog"] *'))
    if (element.scrollHeight > element.clientHeight + 40)
      element.scrollTop = element.scrollHeight;
  await settle();
};

const saveImport = async () => {
  await scrollToEnd();
  await waitFor(() =>
    queryAll(document, 'button').find(
      button =>
        button.textContent?.trim() === 'Save workflow' &&
        !button.hasAttribute('disabled'),
    ),
  );
  await pressButton(document.body, 'Save workflow');
  await scrollToEnd();
};

type ShareApi = {
  prepare: () => Promise<WorkflowSharePrepared>;
  upload?: () => Promise<SharedWorkflowLink>;
};

const shareDialog = ({ prepare, upload = never }: ShareApi) => (
  <ShareWorkflowDialog
    target={{
      hostId: 'local',
      directory: PROJECT_DIRECTORY,
      workflowName: 'standard',
    }}
    onOpenChange={noop}
    api={{ prepare, upload }}
  />
);

const sharing = (
  id: string,
  name: string,
  api: (context: ScenarioContext) => ShareApi,
  play?: Scenario['play'],
) => dialog(id, name, context => shareDialog(api(context)), play);

const uploadShare = async () => {
  await waitFor(() =>
    queryAll(document, 'button').find(
      button =>
        button.textContent?.includes('Upload and create link') &&
        !button.hasAttribute('disabled'),
    ),
  );
  await pressButton(document.body, 'Upload and create link');
};

export const definitionsDockScenario: Scenario = {
  id: 'WF-16',
  name: 'Assistant dock launcher beside the definitions list',
  width: 'wide',
  height: 760,
  render: context => (
    <AssistantHarness
      statuses={buildProviderStates(context.clock)}
      context={listContext}
      directory={`${PROJECT_DIRECTORY}/scenarios/WF-16`}
      seed={{ sessionId: null }}
      open={false}
    >
      <DefinitionsHarness source={loaded(buildCatalog())} />
    </AssistantHarness>
  ),
};

export const editorDockScenario: Scenario = {
  id: 'WF-88',
  name: 'Editor with the assistant drawer open',
  width: 'wide',
  height: 720,
  render: context => (
    <EditorHarness
      context={context}
      catalog={buildCatalog()}
      workflowName="standard"
      dock={dock => (
        <EditorAssistantDock
          dock={dock}
          statuses={buildProviderStates(context.clock)}
        />
      )}
    />
  ),
  play: async root => {
    press(await waitFor(() => query(root, '[data-assistant-toggle]')));
    await settle();
  },
};

export const workflowDialogScenarios: Scenario[] = [
  dialog('WF-133', 'New workflow dialog', () => newWorkflow()),
  dialog(
    'WF-134a',
    'New workflow: name missing',
    () => newWorkflow(),
    () => pressButton(document.body, 'Create'),
  ),
  dialog(
    'WF-134b',
    'New workflow: bad characters in the name',
    () => newWorkflow(),
    submitNew('Release Train'),
  ),
  dialog('WF-135a', 'New workflow: scope hint with a folder', () =>
    newWorkflow(),
  ),
  dialog('WF-135b', 'New workflow: scope hint without a folder', () =>
    newWorkflow({ directory: '' }),
  ),
  dialog(
    'WF-136a',
    'New workflow: opening',
    () => newWorkflow({ existingNames: never }),
    submitNew('release-train'),
  ),
  dialog('WF-136b', 'New workflow: computer offline', () =>
    newWorkflow({ computers: [localComputer({ status: 'disconnected' })] }),
  ),
  dialog(
    'WF-136c',
    'New workflow: the name already exists',
    () => newWorkflow(),
    submitNew('standard'),
  ),
  dialog('WF-137', 'Leave the graph editor confirm', () => (
    <LeaveWorkflowEditorDialog
      leaveEditor={noop}
      setLeaveEditor={noop}
      setEditorDirty={noop}
    />
  )),
];

export const sharingScenarios: Scenario[] = [
  dialog('WF-166', 'Import: the link could not be opened', () =>
    importDialog(
      refusedOffer(
        'The share link expired on Nov 28. Ask the sender for a new link.',
      ),
      never,
    ),
  ),
  importing(
    'WF-167',
    'Import: preview with steps and the warning',
    checked(importResult()),
  ),
  importing(
    'WF-168',
    'Import: possible secrets',
    checked(importResult({ secrets: true })),
  ),
  importing(
    'WF-169',
    'Import: location picker and name validation',
    checked(importResult()),
    async () => {
      typeInto(
        await waitFor(() => query(document, '#import-workflow-name')),
        'Preview Release',
      );
      await scrollToEnd();
      press(query(document, '#import-workflow-location'));
      await settle();
    },
  ),
  importing('WF-170', 'Import: checking the location', never, scrollToEnd),
  importing(
    'WF-171',
    'Import: location error',
    async () => {
      throw new Error(
        'The folder C:/Users/dev/projects/atlas-web is not a Git project.',
      );
    },
    scrollToEnd,
  ),
  importing(
    'WF-172',
    'Import: issues list',
    checked(
      importResult({
        status: 'failed',
        issues: [
          {
            severity: 'error',
            path: 'steps/deploy-preview.md',
            line: 3,
            message:
              'Step "deploy-preview": Only command and action steps declare an external effect.',
          },
          {
            severity: 'error',
            path: 'workflows/preview-release.md',
            line: 2,
            message:
              'Workflow "preview-release" names step "owner-approval", which is not in the bundle.',
          },
        ],
      }),
    ),
    scrollToEnd,
  ),
  importing(
    'WF-173',
    'Import: existing file differs with a suggested name',
    checked(
      importResult({
        states: { lint: 'different', 'preview-release': 'different' },
        suggestedName: 'preview-release-2',
      }),
    ),
    scrollToEnd,
  ),
  importing(
    'WF-174a',
    'Import: save error after the files changed',
    saving(importResult({ status: 'blocked' })),
    saveImport,
  ),
  importing(
    'WF-174b',
    'Import: save error for invalid files',
    saving(
      importResult({
        status: 'failed',
        issues: [
          {
            severity: 'error',
            path: 'steps/lint.md',
            line: 1,
            message:
              'Step "lint" could not be written: the folder is read-only.',
          },
        ],
      }),
    ),
    saveImport,
  ),
  importing(
    'WF-175',
    'Import: overwrite confirm',
    checked(importResult({ states: { lint: 'different' } })),
    async () => {
      await scrollToEnd();
      press(
        await waitFor(() =>
          query(document, '[role="dialog"] [role="checkbox"]'),
        ),
      );
      await settle();
      await pressButton(document.body, 'Save workflow');
    },
  ),
  dialog('WF-176a', 'Import offer: refused', () =>
    importDialog(
      refusedOffer('This link was revoked by the person who shared it.'),
      never,
    ),
  ),
  importing('WF-176b', 'Import offer: ready', checked(importResult())),
  sharing('WF-177', 'Share: scanning', () => ({ prepare: never })),
  sharing('WF-178', 'Share: scan error', () => ({
    prepare: async () => {
      throw new Error('steps/deploy-preview.md could not be read.');
    },
  })),
  sharing('WF-179', 'Share: possible secrets block the upload', () => ({
    prepare: async () => sharePrepared({ secrets: true }),
  })),
  sharing('WF-180', 'Share: size issue', () => ({
    prepare: async () =>
      sharePrepared({
        sizeIssue:
          'The workflow is 212 KB. Shared workflows can be at most 192 KB; shorten the step bodies.',
      }),
  })),
  sharing('WF-181', 'Share: upload preview', () => ({
    prepare: async () => sharePrepared(),
  })),
  sharing(
    'WF-182',
    'Share: upload failed',
    () => ({
      prepare: async () => sharePrepared(),
      upload: async () => {
        throw new Error('nesvo.dev answered 503. Try again later.');
      },
    }),
    uploadShare,
  ),
  sharing(
    'WF-183',
    'Share: shared with the link and Copy',
    context => ({
      prepare: async () => sharePrepared(),
      upload: async () => sharedLink(context.clock),
    }),
    uploadShare,
  ),
];
