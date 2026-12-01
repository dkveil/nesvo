import { useState } from 'react';
import WorkflowAssistantDock from '@/widgets/workflow-assistant';
import { AutomationBusy } from '@/widgets/automations';
import { StatusMessage } from '@/shared/ui/status-message';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { buildProviderStates } from '../fixtures/provider-states';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';

const noop = () => undefined;

export const AutomationBusyHarness = ({
  context,
}: {
  context: ScenarioContext;
}) => {
  const [drawerHost, setDrawerHost] = useState<HTMLDivElement | null>(null);
  return (
    <div className="flex flex-col gap-3 p-4">
      <StatusMessage>
        <AutomationBusy
          label="Automation Nightly dependency check"
          stopping={false}
          canStop
          onStop={noop}
        />
      </StatusMessage>
      <StatusMessage>
        <AutomationBusy
          label="Automation Weekly release notes"
          stopping
          canStop={false}
          onStop={noop}
        />
      </StatusMessage>
      <div ref={setDrawerHost} className="relative h-24">
        <div className="absolute right-3 bottom-3">
          <WorkflowAssistantDock
            hostId="local"
            directory={PROJECT_DIRECTORY}
            drawerHost={drawerHost}
            open={false}
            context={{
              view: 'automations',
              workflowName: null,
              document: null,
              selection: [],
            }}
            statuses={buildProviderStates(context.clock)}
            computers={[localComputer()]}
            sessions={[]}
            proposals={{}}
            changes={[]}
            refusals={[]}
            onRefreshProvider={noop}
            onApplied={noop}
            onOpenSession={noop}
            onLoadSession={noop}
            onStop={async () => undefined}
            onUndo={() => new Promise<never>(noop)}
          />
        </div>
      </div>
    </div>
  );
};
