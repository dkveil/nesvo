import { WorkflowGateHostContext } from '@/features/workflow-gate-decision/workflow-gate-host';
import { StepResult } from '@/widgets/workflow-step-result';
import type { RenderedScenario, ScenarioContext } from '../scenario';
import { fixtureId } from '../fixtures/fixture-id';
import { scenarioGateHost } from '../fixtures/scenario-hosts';
import { mappedCheckRecord, typecheckAttempts } from '../fixtures/step-results';
import { stubWorkflowsApi } from '../fixtures/stub-api';
import { buildWorkflowRun } from '../fixtures/workflow-runs';
import { press, waitFor } from '../scenario-play';

const noop = () => undefined;

const runOf = (context: ScenarioContext, namespace: number) =>
  buildWorkflowRun({
    clock: context.clock,
    id: fixtureId(namespace, 1),
    sessionId: fixtureId(namespace, 2),
    status: 'checking',
  });

const undoConflict = scenarioGateHost({
  assistantUndo: async () => ({
    status: 'conflict',
    changeId: fixtureId(7502, 2),
    current: null,
    message:
      'The project mapping changed after this run. Review it in Settings before undoing.',
  }),
});

export const stepResultScenario: RenderedScenario = {
  id: 'WF5',
  name: 'Step result: attempts, outputs, evidence and history',
  width: 'panel',
  height: 620,
  render: context => {
    const run = runOf(context, 7503);
    return (
      <div className="p-4">
        <StepResult
          run={run}
          steps={typecheckAttempts(context.clock, run)}
          index={0}
          api={stubWorkflowsApi()}
          onInbox={noop}
          onSession={noop}
        />
      </div>
    );
  },
};

export const checkObservationScenario: RenderedScenario = {
  id: 'GA-30',
  name: 'Check observation: Undo project mapping',
  width: 'panel',
  height: 560,
  render: context => {
    const run = runOf(context, 7504);
    return (
      <WorkflowGateHostContext.Provider value={undoConflict}>
        <div className="p-4">
          <StepResult
            run={run}
            steps={[mappedCheckRecord(context.clock, run)]}
            index={0}
            api={stubWorkflowsApi()}
            onInbox={noop}
            onSession={noop}
          />
        </div>
      </WorkflowGateHostContext.Provider>
    );
  },
  play: async root =>
    press(
      await waitFor(() =>
        [...root.querySelectorAll('button')].find(button =>
          button.textContent?.includes('Undo Project mapping'),
        ),
      ),
    ),
};
