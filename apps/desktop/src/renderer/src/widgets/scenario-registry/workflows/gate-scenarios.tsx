import type { ReactNode } from 'react';
import type {
  DesktopWorkflowStepRecord,
  GateRuleOverview,
} from '@nesvo/contracts';
import { GateRuleRunDetails } from '@/features/gate-rules/gate-rule-run-details';
import { GateRuleUndo } from '@/features/gate-rules/gate-rule-undo';
import { WorkflowGateDecision } from '@/features/workflow-gate-decision';
import { GateAutonomy } from '@/features/workflow-gate-decision/gate-autonomy';
import { GateTrust } from '@/features/workflow-gate-decision/gate-trust';
import {
  WorkflowGateHostContext,
  type WorkflowGateHost,
} from '@/features/workflow-gate-decision/workflow-gate-host';
import type { Scenario, ScenarioContext } from '../scenario';
import { fixtureId } from '../fixtures/fixture-id';
import { scenarioGateHost } from '../fixtures/scenario-hosts';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { byText, settle, waitFor } from '../scenario-play';
import { pressButton } from './editor-play';
import { autonomyView, gateHost, overview, trustView } from './gate-fixtures';
import { PreloadScope } from './preload-scope';
import { buildWorkflow, standardSteps } from './workflow-catalog';
import { buildRecord, buildRun } from './workflow-run-fixtures';

const noop = () => undefined;
const pending = () => new Promise<never>(() => undefined);

const memoryWorkflow = buildWorkflow('standard', standardSteps, {
  description: 'Plan review, checks, code review and owner approval.',
  decision_memory: 'review',
});

const gateRun = (context: ScenarioContext) =>
  buildRun({
    clock: context.clock,
    id: fixtureId(8801, 1),
    sessionId: fixtureId(8801, 2),
    status: 'awaiting-human',
    phase: 'pre-push',
    workflow: memoryWorkflow,
  });

const gateStep = (
  context: ScenarioContext,
  recommendation?: DesktopWorkflowStepRecord['recommendation'],
) =>
  buildRecord({
    clock: context.clock,
    id: fixtureId(8801, 10),
    run: gateRun(context),
    index: 4,
    state: 'awaiting-human',
    overrides: {
      reviewId: fixtureId(8801, 20),
      reviewVersion: 1,
      ...(recommendation ? { recommendation } : {}),
    },
  });

const wouldApprove = {
  outcome: 'would-approve' as const,
  reason:
    'The change stays in the light lane and matches 11 earlier approvals.',
  precedents: ['typecheck', 'unit-tests'],
};

const needsApproval = {
  outcome: 'needs-approval' as const,
  reason: 'The diff touches src/billing, which always needs a person.',
};

const frame = (host: WorkflowGateHost, children: ReactNode) => (
  <WorkflowGateHostContext.Provider value={host}>
    <div className="grid grid-cols-1 gap-3 p-4">{children}</div>
  </WorkflowGateHostContext.Provider>
);

type DecisionInput = {
  recommendation?: DesktopWorkflowStepRecord['recommendation'];
  enabled?: boolean;
  host?: WorkflowGateHost;
};

const decision =
  ({
    recommendation = wouldApprove,
    enabled = true,
    host = scenarioGateHost(),
  }: DecisionInput = {}) =>
  (context: ScenarioContext) =>
    frame(
      host,
      <WorkflowGateDecision
        run={gateRun(context)}
        step={gateStep(context, recommendation)}
        enabled={enabled}
      />,
    );

const gate = (
  id: string,
  name: string,
  render: Scenario['render'],
  play?: Scenario['play'],
  height = 420,
): Scenario => ({
  id,
  name,
  width: 'panel',
  height,
  render,
  ...(play ? { play } : {}),
});

const openSummary = (text: string) => async (root: HTMLElement) => {
  (await waitFor(() => byText(root, 'summary', text)))?.click();
  await settle();
};

const trust =
  (view: (context: ScenarioContext) => Parameters<typeof gateHost>[0]) =>
  (context: ScenarioContext) =>
    frame(
      gateHost(view(context)),
      <GateTrust
        hostId="local"
        directory={PROJECT_DIRECTORY}
        workflow="standard"
        gate="owner-approval"
        assistant
        onSession={noop}
      />,
    );

const autonomy = (view: ReturnType<typeof autonomyView>) => () =>
  frame(
    gateHost({ autonomy: view }),
    <GateAutonomy
      hostId="local"
      directory={PROJECT_DIRECTORY}
      workflow="standard"
      gate="owner-approval"
    />,
  );

const runDetails =
  (read: (context: ScenarioContext) => Promise<GateRuleOverview>) =>
  (context: ScenarioContext) => (
    <PreloadScope
      overrides={{
        subscribe: () => noop,
        gateRules: input =>
          input.action === 'read' ? read(context) : pending(),
      }}
    >
      <div className="p-4">
        <GateRuleRunDetails
          run={gateRun(context)}
          hostId="local"
          enabled
          onSession={noop}
        />
      </div>
    </PreloadScope>
  );

const generation = (
  context: ScenarioContext,
  status: 'running' | 'none',
  retries = 0,
) =>
  overview({
    generation: {
      runId: gateRun(context).id,
      sessionId: status === 'running' ? fixtureId(8801, 30) : null,
      status,
      reason: null,
      retries,
    },
  });

export const gateScenarios: Scenario[] = [
  gate(
    'WF-184a',
    'Gate decision: would approve with the approval note',
    decision(),
    openSummary('Approval note'),
  ),
  gate(
    'WF-184b',
    'Gate decision: needs approval',
    decision({ recommendation: needsApproval }),
  ),
  gate('WF-185a', 'Gate decision: fix comment box', decision(), root =>
    pressButton(root, 'Fix'),
  ),
  gate('WF-185b', 'Gate decision: reject comment box', decision(), root =>
    pressButton(root, 'Reject'),
  ),
  gate(
    'WF-186a',
    'Gate decision: saving',
    decision({ host: scenarioGateHost({ decideGate: pending }) }),
    root => pressButton(root, 'Accept'),
  ),
  gate('WF-186b', 'Gate decision: offline', decision({ enabled: false })),
  gate(
    'WF-186c',
    'Gate decision: error',
    decision({
      host: scenarioGateHost({
        decideGate: async () => {
          throw new Error('The review version changed. Reload the step.');
        },
      }),
    }),
    root => pressButton(root, 'Accept'),
  ),
  gate(
    'WF-187',
    'Gate trust: decision cases, safe to automate and still needed me',
    trust(context => ({
      trust: trustView({ clock: context.clock, cases: true }),
    })),
    root => pressButton(root, 'Show 4 decision cases'),
    900,
  ),
  gate(
    'WF-188a',
    'Gate trust: accepted split',
    trust(context => ({
      trust: trustView({ clock: context.clock, split: true }),
    })),
  ),
  gate(
    'WF-188b',
    'Gate trust: split needs review after a definition change',
    trust(context => ({
      trust: trustView({ clock: context.clock, split: true, current: false }),
    })),
  ),
  gate(
    'WF-189',
    'Gate trust: trust conditions with the lane expression',
    trust(context => ({
      trust: trustView({ clock: context.clock, proposal: true }),
    })),
    root => pressButton(root, 'Edit'),
    900,
  ),
  gate(
    'WF-190',
    'Gate trust: failure',
    trust(() => ({
      failure: 'Studio Mac could not read the gate trust record.',
    })),
  ),
  gate(
    'WF-191a',
    'Gate autonomy: Narrow the decision with no compared decisions yet',
    autonomy(autonomyView({ level: 2 })),
  ),
  gate(
    'WF-191b',
    'Gate autonomy: Decide within policy',
    autonomy(autonomyView({ level: 4, observations: 20, agreements: 18 })),
  ),
  gate(
    'WF-192a',
    'Gate rule run details: drafting',
    runDetails(async context => generation(context, 'running')),
  ),
  gate(
    'WF-192b',
    'Gate rule run details: none proposed',
    runDetails(async context => generation(context, 'none')),
  ),
  gate(
    'WF-192c',
    'Gate rule run details: error',
    runDetails(async () => {
      throw new Error('The gate rule proposals could not be read.');
    }),
  ),
  gate(
    'WF-193',
    'Gate rule undo with an error',
    () => (
      <PreloadScope
        overrides={{
          workflows: {
            assistantUndo: async () => ({
              status: 'conflict',
              changeId: fixtureId(8802, 2),
              current: null,
              message:
                'Gate rule rule-0007 changed after the assistant added it. Review it in Settings before undoing.',
            }),
          },
        }}
      >
        <div className="flex flex-col items-start gap-2 p-4">
          <GateRuleUndo
            hostId="local"
            input={{
              conversationId: fixtureId(8802, 1),
              changeId: fixtureId(8802, 2),
            }}
          />
        </div>
      </PreloadScope>
    ),
    root => pressButton(root, 'Undo'),
  ),
];
