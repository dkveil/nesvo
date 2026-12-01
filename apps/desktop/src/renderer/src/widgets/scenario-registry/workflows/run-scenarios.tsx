import type { ComponentProps } from 'react';
import type { DefinitionCatalog } from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import { WorkflowGateHostContext } from '@/features/workflow-gate-decision/workflow-gate-host';
import { RunPopover } from '@/widgets/workflow-graph-editor/run-popover';
import { WorkflowMemory } from '@/widgets/workflow-graph-editor/workflow-memory';
import type { Scenario, ScenarioContext } from '../scenario';
import { buildProviderStates } from '../fixtures/provider-states';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { press, query, settle, waitFor } from '../scenario-play';
import { pressButton } from './editor-play';
import { autonomyView, gateHost, trustView } from './gate-fixtures';
import { chooseOption, openGroup } from './inspector-play';
import { emptyLessons, ownerPrecedent, reviewRules } from './memory-fixtures';
import { PreloadScope } from './preload-scope';
import { buildCatalog, standardSteps } from './workflow-catalog';

const noop = () => undefined;

type PopoverProps = ComponentProps<typeof RunPopover>;

const runPopover = (
  context: ScenarioContext,
  overrides: Partial<PopoverProps> = {},
) => (
  <div className="flex justify-end p-4">
    <RunPopover
      workflowName="standard"
      lanesEnabled={false}
      directory={PROJECT_DIRECTORY}
      specs={buildCatalog().specs}
      statuses={buildProviderStates(context.clock)}
      blockedReason={null}
      fullAccessEnabled={false}
      onRefreshProvider={noop}
      onRun={async () => undefined}
      {...overrides}
    />
  </div>
);

const openRun = async (root: HTMLElement) => {
  press(await waitFor(() => query(root, '[aria-label="Run workflow"]')));
  await settle();
};

const popover = (
  id: string,
  name: string,
  overrides: (context: ScenarioContext) => Partial<PopoverProps>,
  play: Scenario['play'] = openRun,
): Scenario => ({
  id,
  name,
  width: 'chat',
  height: 640,
  render: context => runPopover(context, overrides(context)),
  play,
});

const notReady = (context: ScenarioContext): ProviderStates => {
  const statuses = buildProviderStates(context.clock);
  return {
    'Claude Code': { ...statuses['Claude Code'], status: null },
    Codex: { ...statuses.Codex, status: null },
  };
};

const withCodexModes = (
  context: ScenarioContext,
  modes: string[],
): ProviderStates => {
  const statuses = buildProviderStates(context.clock);
  const codex = statuses.Codex.status!;
  const claude = statuses['Claude Code'];
  return {
    'Claude Code': { ...claude, status: null },
    Codex: {
      ...statuses.Codex,
      status: { ...codex, modes: modes as typeof codex.modes },
    },
  };
};

const memoryCatalog = (entries: boolean): DefinitionCatalog =>
  buildCatalog(
    entries
      ? { precedents: [ownerPrecedent], gateRules: reviewRules }
      : undefined,
  );

const memory = (
  context: ScenarioContext,
  catalog: () => Promise<DefinitionCatalog>,
) => (
  <PreloadScope
    overrides={{
      subscribe: () => noop,
      readLessons: async () => emptyLessons(context.clock),
      workflows: { listDefinitions: catalog },
    }}
  >
    <WorkflowGateHostContext.Provider
      value={gateHost({
        trust: trustView({ clock: context.clock, cases: true }),
        autonomy: autonomyView({ observations: 12, agreements: 11 }),
      })}
    >
      <WorkflowMemory
        hostId="local"
        directory={PROJECT_DIRECTORY}
        name="standard"
        steps={standardSteps.map(step => step.name)}
        onSession={noop}
      />
    </WorkflowGateHostContext.Provider>
  </PreloadScope>
);

export const runScenarios: Scenario[] = [
  popover('WF-77', 'Run popover: ready', () => ({})),
  popover('WF-78', 'Run popover: no task spec names this workflow', () => ({
    specs: [],
  })),
  popover('WF-79', 'Run popover: provider not ready', context => ({
    statuses: notReady(context),
  })),
  popover('WF-80', 'Run popover: no permission mode reported', context => ({
    statuses: withCodexModes(context, []),
  })),
  popover(
    'WF-81',
    'Run popover: Full access off',
    context => ({
      statuses: withCodexModes(context, [
        'read-only',
        'supervised',
        'full-access',
      ]),
    }),
    async root => {
      await openRun(root);
      press(
        await waitFor(() =>
          query(
            document,
            '[aria-label="Run workflow"][role="dialog"] [id$="-mode"]',
          ),
        ),
      );
      await settle();
    },
  ),
  popover(
    'WF-82',
    'Run popover: review flags',
    () => ({
      reviewFlags: [
        'Step "open-pull-request" has an external effect and may run without a human gate upstream because the step sets waive_human_gate.',
        'Step "code-review" lets its agent run "git push", which changes remote state.',
      ],
    }),
    async root => {
      await openRun(root);
      await openGroup(document.body, 'Review flags');
    },
  ),
  popover(
    'WF-83',
    'Run popover: failure',
    () => ({
      onRun: async () => {
        throw new Error('Codex refused the permission mode for this folder.');
      },
    }),
    async root => {
      await openRun(root);
      await pressButton(document.body, 'Start task');
    },
  ),
  popover('WF-84', 'Run popover: full-lane option', () => ({
    lanesEnabled: true,
  })),
  {
    id: 'WF-85',
    name: 'Workflow memory: filter, entries and human-step undo',
    width: 'panel',
    height: 900,
    render: context => memory(context, async () => memoryCatalog(true)),
    play: async root => {
      await chooseOption(
        await waitFor(() => query(root, 'button[role="combobox"]')),
        'owner-approval',
      );
    },
  },
  {
    id: 'WF-86',
    name: 'Workflow memory: error',
    width: 'panel',
    height: 400,
    render: context =>
      memory(context, async () => {
        throw new Error('The workflows folder could not be read.');
      }),
  },
  {
    id: 'WF-87',
    name: 'Workflow memory: empty',
    width: 'panel',
    height: 400,
    render: context => memory(context, async () => memoryCatalog(false)),
  },
];
