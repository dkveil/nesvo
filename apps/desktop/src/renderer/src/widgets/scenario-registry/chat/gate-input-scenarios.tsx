import { WorkflowGateDecision } from '@/features/workflow-gate-decision';
import { GateAutonomy } from '@/features/workflow-gate-decision/gate-autonomy';
import { PolicyOverride } from '@/features/workflow-gate-decision/policy-override';
import { WorkflowGateHostContext } from '@/features/workflow-gate-decision/workflow-gate-host';
import type { RenderedScenario } from '../scenario';
import { fixtureId } from '../fixtures/fixture-id';
import { scenarioGateHost } from '../fixtures/scenario-hosts';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { buildStepRecord, buildWorkflowRun } from '../fixtures/workflow-runs';

const gateHost = scenarioGateHost({
  gateRules: async () => ({
    enabled: true,
    proposals: [],
    generation: null,
    autonomy: {
      settings: { revision: 3, level: 1, minimum: 10, windowDays: 30 },
      observations: 14,
      agreements: 13,
      overrides: 1,
      proposal: 2,
      considerNarrowing: false,
    },
  }),
});

export const gateInputScenario: RenderedScenario = {
  id: 'GA-33',
  name: 'Typed gate input, policy override and gate autonomy',
  width: 'panel',
  height: 720,
  render: context => {
    const run = buildWorkflowRun({
      clock: context.clock,
      id: fixtureId(7601, 1),
      sessionId: fixtureId(7601, 2),
      status: 'awaiting-human',
    });
    const step = {
      ...buildStepRecord({
        clock: context.clock,
        id: fixtureId(7601, 3),
        run,
        state: 'awaiting-human',
      }),
      decisionForm: {
        form: {
          kind: 'choice' as const,
          options: [
            { id: 'ship', label: 'Ship to staging' },
            { id: 'hold', label: 'Hold for design review' },
            { id: 'split', label: 'Split into two pull requests' },
          ],
        },
      },
    };
    return (
      <WorkflowGateHostContext.Provider value={gateHost}>
        <div className="space-y-4 p-4">
          <WorkflowGateDecision run={run} step={step} enabled />
          <PolicyOverride hostId="local" runId={run.id} stepId={step.id} />
          <GateAutonomy
            hostId="local"
            directory={PROJECT_DIRECTORY}
            workflow="standard"
            gate="owner-approval"
          />
        </div>
      </WorkflowGateHostContext.Provider>
    );
  },
};
