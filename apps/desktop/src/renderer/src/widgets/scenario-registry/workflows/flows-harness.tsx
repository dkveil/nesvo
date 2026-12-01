import type {
  Computer,
  CoordinatorWakeState,
  DecisionRoute,
  DesktopSession,
  DesktopWorkflowRun,
  DesktopWorkflowStepRecord,
} from '@nesvo/contracts';
import WorkflowFlows from '@/widgets/workflow-flows';
import { entityKey } from '@/shared/lib/host-key';
import { localComputer } from '../fixtures/computers';

const noop = () => undefined;

export type FlowsInput = {
  computers?: Computer[];
  sessions: DesktopSession[];
  runs?: DesktopWorkflowRun[];
  steps?: DesktopWorkflowStepRecord[];
  wakeStates?: Map<string, CoordinatorWakeState>;
  parentRouted?: string[];
};

export const FlowsHarness = ({
  computers = [localComputer()],
  sessions,
  runs = [],
  steps = [],
  wakeStates = new Map(),
  parentRouted = [],
}: FlowsInput) => {
  const routeOf = (session: DesktopSession): DecisionRoute =>
    parentRouted.includes(entityKey(session)) ? 'parent' : 'inbox';
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <WorkflowFlows
        computers={computers}
        sessions={sessions}
        runs={runs}
        steps={steps}
        wakeStates={wakeStates}
        reviews={[]}
        inboxItems={[]}
        routeOf={routeOf}
        onSession={noop}
        onInbox={noop}
        onDecisionSession={noop}
      />
    </div>
  );
};
