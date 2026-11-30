import { NavigationRail } from '@/widgets/navigation-rail';
import { ProviderUsage } from '@/widgets/provider-rail';
import type { ScenarioContext } from '../scenario';
import { usageStates } from '../fixtures/usage';

const noop = () => undefined;

export const RailHarness = ({
  context,
  sidebarOpen,
}: {
  context: ScenarioContext;
  sidebarOpen: boolean;
}) => (
  <NavigationRail
    sidebarOpen={sidebarOpen}
    dragTopBar={false}
    pendingActions={3}
    inbox={false}
    workflows
    automations={false}
    automationsAvailable
    hostName="Studio Mac"
    onCreate={noop}
    onInbox={noop}
    onWorkflows={noop}
    onAutomations={noop}
    onPullRequests={noop}
    onCosts={noop}
    onSettings={noop}
    onComputers={noop}
    usage={
      <ProviderUsage
        hostId="local"
        computerName="Studio Mac"
        connected
        states={usageStates(context.clock, 'current-medium', 'current-low')}
        onRefresh={noop}
        layout="column"
        popoverSide="top"
      />
    }
  />
);
