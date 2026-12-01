import type {
  DefinitionCatalog,
  DesktopApi,
  SaveWorkflowDefinitionInput,
} from '@nesvo/contracts';
import type { Scenario, ScenarioContext } from '../scenario';
import { focusVisible, press, query, settle, waitFor } from '../scenario-play';
import { EditorHarness, type EditorHarnessProps } from './editor-harness';
import {
  editorReady,
  hoverEdgeLabel,
  makeDirty,
  pressButton,
  pressLabel,
  pressShortcut,
  saveWorkflow,
  selectNode,
} from './editor-play';
import {
  allTypesWorkflow,
  attemptsRun,
  flawedWorkflow,
  longNameWorkflow,
  overlayCatalog,
  overlayRun,
  routedWorkflow,
} from './editor-fixtures';
import { workflowJob } from './memory-fixtures';
import {
  buildCatalog,
  buildWorkflow,
  definitionPath,
  ownerApproval,
} from './workflow-catalog';

const EDITOR_HEIGHT = 720;

type HarnessInput = Omit<EditorHarnessProps, 'context'>;

const editor = (
  id: string,
  name: string,
  build: (context: ScenarioContext) => HarnessInput,
  play?: Scenario['play'],
  width: Scenario['width'] = 'wide',
): Scenario => ({
  id,
  name,
  width,
  height: EDITOR_HEIGHT,
  render: context => <EditorHarness context={context} {...build(context)} />,
  play: play ?? editorReady,
});

const saved = (catalog: DefinitionCatalog = buildCatalog()) => ({
  catalog,
  workflowName: catalog.workflows[0]?.name ?? null,
});

const fresh = (catalog: DefinitionCatalog = buildCatalog()) => ({
  catalog,
  workflowName: null,
});

const single = (workflow: DefinitionCatalog['workflows'][number]) =>
  saved(buildCatalog({ workflows: [workflow] }));

type SaveResult = Awaited<
  ReturnType<DesktopApi['workflows']['saveDefinition']>
>;

const saving = (
  respond: (input: SaveWorkflowDefinitionInput) => Promise<SaveResult>,
): Partial<DesktopApi['workflows']> => ({
  saveDefinition: (_hostId, input) => respond(input),
});

const conflict = (currentHash: string | null) =>
  saving(async input => ({
    type: 'workflow-definition-conflict',
    scope: input.scope,
    kind: input.kind,
    name: input.name,
    path: definitionPath(input.scope, 'workflows', input.name),
    currentHash,
    document: currentHash
      ? '---\nname: standard\ndescription: Plan review, checks and owner approval.\nsteps:\n  - plan-review\n  - typecheck\n  - owner-approval\n---\n\nEdited on the laptop while the editor was open.'
      : null,
  }));

const refused = (kind: 'step' | 'workflow') =>
  saving(async input =>
    input.kind === kind
      ? {
          type: 'workflow-definition-refused',
          issues: [
            {
              severity: 'error',
              path: definitionPath('project', `${kind}s`, input.name),
              line: 3,
              message:
                kind === 'step'
                  ? `Step "${input.name}": a step with this name already exists in the global folder.`
                  : 'Workflow "standard": the steps list names "typecheck-copy", which is not in the catalog.',
            },
          ],
        }
      : buildCatalog(),
  );

const failingSave = saving(async () => {
  throw new Error('The host closed the connection while writing the file.');
});

const pendingSave = saving(() => new Promise<SaveResult>(() => undefined));

const unsavedRun = async (root: HTMLElement) => {
  await makeDirty(root);
  await pressLabel(root, 'Run workflow');
};

const openShareHint = async (root: HTMLElement) => {
  await editorReady(root);
  focusVisible(
    (
      await waitFor(() =>
        [...root.querySelectorAll('button')].find(button =>
          button.textContent?.includes('Share…'),
        ),
      )
    )?.parentElement ?? null,
  );
};

export const editorScenarios: Scenario[] = [
  editor('WF-37', 'Editor of a saved workflow', () => saved()),
  editor('WF-38', 'New workflow with the Add first step tile', () => fresh()),
  editor('WF-39', 'Unsaved changes', () => saved(), makeDirty),
  editor(
    'WF-40',
    'Saving',
    () => ({ ...saved(), workflows: pendingSave }),
    async root => {
      await makeDirty(root);
      await saveWorkflow(root);
    },
  ),
  editor(
    'WF-41',
    'Name placeholder Untitled workflow and the Global scope badge',
    () =>
      fresh(
        buildCatalog({
          roots: { global: 'C:/Users/dev/.nesvo', project: null },
        }),
      ),
    async root => {
      await editorReady(root);
      await pressLabel(root, 'Close inspector');
    },
  ),
  editor(
    'WF-42',
    'Run disabled until the workflow is saved',
    () => saved(),
    unsavedRun,
  ),
  editor(
    'WF-43',
    'Run disabled while the workflow has errors',
    () => single(flawedWorkflow),
    async root => {
      await editorReady(root);
      await pressLabel(root, 'Run workflow');
    },
  ),
  editor(
    'WF-44a',
    'Share disabled: unsaved',
    () => saved(),
    async root => {
      await makeDirty(root);
      await openShareHint(root);
    },
  ),
  editor(
    'WF-44b',
    'Share disabled: errors',
    () => single(flawedWorkflow),
    openShareHint,
  ),
  editor('WF-45a', 'Undo available, redo not', () => saved(), makeDirty),
  editor(
    'WF-45b',
    'Redo available, undo not',
    () => saved(),
    async root => {
      await makeDirty(root);
      await pressLabel(root, 'Undo');
    },
  ),
  editor('WF-46', 'Toolbar with error and warning counts', () =>
    single(flawedWorkflow),
  ),
  editor(
    'WF-47',
    'Lessons & decisions button on a saved workflow',
    () => saved(),
    async root => {
      await editorReady(root);
      focusVisible(query(root, '[aria-label="Lessons & decisions"]'));
    },
  ),
  editor('WF-48', 'Last run overlay toggle', context => ({
    ...saved(),
    runOverlay: attemptsRun(context),
  })),
  editor(
    'WF-49',
    'Toolbar wrapped on a narrow width',
    () => saved(),
    editorReady,
    'panel',
  ),
  editor(
    'WF-50',
    'Issues strip open with the list',
    () => single(flawedWorkflow),
    async root => {
      await editorReady(root);
      await pressButton(root, 'Validate');
    },
  ),
  editor(
    'WF-51',
    'Issues strip open with No issues',
    () => ({ ...saved(), workflows: failingSave }),
    async root => {
      await makeDirty(root);
      await pressButton(root, 'Validate');
      await saveWorkflow(root);
    },
  ),
  editor(
    'WF-52',
    'Banner: could not save',
    () => ({ ...saved(), workflows: failingSave }),
    async root => {
      await makeDirty(root);
      await saveWorkflow(root);
    },
  ),
  editor(
    'WF-53',
    'Banner: the host refused the workflow file',
    () => ({ ...saved(), workflows: refused('workflow') }),
    async root => {
      await makeDirty(root);
      await saveWorkflow(root);
    },
  ),
  editor(
    'WF-54',
    'Banner: the host refused a step',
    () => ({ ...saved(), workflows: refused('step') }),
    async root => {
      await selectNode(root, 'typecheck');
      await pressShortcut('d');
      await saveWorkflow(root);
    },
  ),
  editor(
    'WF-55',
    'Banner: could not reload',
    () => ({
      ...saved(),
      workflows: {
        ...conflict('b'.repeat(64)),
        listDefinitions: async () => {
          throw new Error('Studio Mac stopped responding.');
        },
      },
    }),
    async root => {
      await makeDirty(root);
      await saveWorkflow(root);
      await pressButton(document.body, 'Reload');
    },
  ),
  editor(
    'WF-56',
    'Transient notice after saving a step with errors',
    () => single(flawedWorkflow),
    async root => {
      await selectNode(root, 'typecheck');
      await pressButton(root, 'Save step');
    },
  ),
  editor(
    'WF-57',
    'File changed on disk dialog',
    () => ({ ...saved(), workflows: conflict('b'.repeat(64)) }),
    async root => {
      await makeDirty(root);
      await saveWorkflow(root);
    },
  ),
  editor(
    'WF-58',
    'File removed on disk dialog',
    () => ({ ...saved(), workflows: conflict(null) }),
    async root => {
      await makeDirty(root);
      await saveWorkflow(root);
    },
  ),
  editor(
    'WF-59',
    'Discard unsaved changes confirm',
    () => saved(),
    async root => {
      await makeDirty(root);
      await pressLabel(root, 'Close graph editor');
    },
  ),
  editor('WF-60', 'Canvas with phase frames', () => saved()),
  editor('WF-61', 'Node per step type', () => single(allTypesWorkflow)),
  editor('WF-62', 'Human node subtitle Waits for your decision', () =>
    single(buildWorkflow('approval-only', [ownerApproval])),
  ),
  editor('WF-63', 'Nodes with error and warning counts', () =>
    single(flawedWorkflow),
  ),
  editor(
    'WF-64',
    'Draft node with the New badge',
    () => saved(),
    async root => {
      await selectNode(root, 'code-review');
      await pressShortcut('d');
    },
  ),
  editor('WF-65', 'Node added by the assistant', () => ({
    ...saved(),
    assistantAdded: ['code-review', 'unit-tests'],
  })),
  editor('WF-66', 'Node routing failure through the failure port', () =>
    single(routedWorkflow),
  ),
  editor('WF-67', 'Editable nodes with free-port add handles', () => saved()),
  editor(
    'WF-68',
    'Node selected with its toolbar and failure handle',
    () => saved(),
    root => selectNode(root, 'code-review'),
  ),
  editor('WF-69', 'Node with a long name and subtitle', () =>
    single(longNameWorkflow),
  ),
  editor('WF-70', 'Start node with manual run and automations', context => ({
    ...saved(),
    jobs: [
      workflowJob(context.clock, 1, 'Nightly standard run'),
      workflowJob(context.clock, 2, 'Weekday morning checks'),
    ],
  })),
  editor(
    'WF-71',
    'Edges: success, failure, any, predicate and the insert control',
    () => single(routedWorkflow),
    root => hoverEdgeLabel(root, 'collect-logs on failure'),
  ),
  editor(
    'WF-72',
    'Canvas controls with the minimap on and tidy disabled',
    () => fresh(),
    async root => {
      await editorReady(root);
      await pressLabel(root, 'Minimap');
    },
  ),
  editor(
    'WF-73',
    'Node picker with used steps, other phases and New entries',
    () => saved(),
    async root => {
      await editorReady(root);
      press(
        await waitFor(() =>
          query(
            root,
            '[data-node-add="code-review"][data-node-add-when="success"]',
          ),
        ),
      );
      await settle();
    },
  ),
  editor('WF-74', 'Run overlay with every step state', context => ({
    catalog: overlayCatalog(),
    workflowName: 'run-states',
    runOverlay: overlayRun(context),
  })),
  editor('WF-75', 'Run overlay with attempt counts', context => ({
    ...saved(),
    runOverlay: attemptsRun(context),
  })),
  editor(
    'WF-76',
    'Inspector on a run step with the lane',
    context => ({ ...saved(), runOverlay: attemptsRun(context) }),
    root => selectNode(root, 'typecheck'),
  ),
];
