import type { DefinitionCatalog } from '@nesvo/contracts';
import { SessionWorkflowChip } from '@/features/session-workflow';
import type { AssignedWorkflow } from '@/features/session-workflow/workflow-options';
import type { RenderedScenario } from '../scenario';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { buildDefinitionCatalog } from '../fixtures/workflow-runs';
import { press, query, waitFor } from '../scenario-play';
import { ScenarioPadding } from '../scenario-padding';

const noop = () => undefined;

const openChip = async (root: HTMLElement) =>
  press(await waitFor(() => query(root, '[data-session-workflow]')));

const chip = (
  assigned: AssignedWorkflow | null,
  listDefinitions: () => Promise<DefinitionCatalog>,
) => (
  <ScenarioPadding>
    <div className="pt-80">
      <SessionWorkflowChip
        hostId="local"
        directory={PROJECT_DIRECTORY}
        provider="Codex"
        assigned={assigned}
        disabled={false}
        onAssign={noop}
        onOpenEditor={noop}
        listDefinitions={listDefinitions}
      />
    </div>
  </ScenarioPadding>
);

export const workflowChipScenarios: RenderedScenario[] = [
  {
    id: 'GA-17',
    name: 'Workflow chip popover: catalog with a missing assignment',
    width: 'chat',
    height: 460,
    render: context =>
      chip({ name: 'nightly-audit', root: 'project' }, async () =>
        buildDefinitionCatalog(context.clock),
      ),
    play: openChip,
  },
  {
    id: 'GA-17a',
    name: 'Workflow chip popover: loading',
    width: 'chat',
    height: 460,
    render: () =>
      chip(null, () => new Promise<DefinitionCatalog>(() => undefined)),
    play: openChip,
  },
  {
    id: 'GA-17b',
    name: 'Workflow chip popover: error',
    width: 'chat',
    height: 460,
    render: () =>
      chip({ name: 'standard', root: 'project' }, async () => {
        throw new Error('The workflows folder could not be read.');
      }),
    play: openChip,
  },
];
