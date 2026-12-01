import type { ReactNode } from 'react';
import { NavigationRail } from '@/widgets/navigation-rail';
import { navigationDestinations } from '@/widgets/navigation-rail/navigation-destinations';
import { ProviderUsage } from '@/widgets/provider-rail';
import type { ScenarioContext } from '../scenario';
import { usageStates } from '../fixtures/usage';

const noop = () => undefined;

export const RailHarness = ({
  context,
  sidebarOpen,
  update,
}: {
  context: ScenarioContext;
  sidebarOpen: boolean;
  update?: ReactNode;
}) => (
  <NavigationRail
    update={update}
    sidebarOpen={sidebarOpen}
    dragTopBar={false}
    destinations={navigationDestinations({
      isVisible: () => true,
      current: 'workflows',
      pendingActions: 3,
      hostName: 'Studio Mac',
      multipleComputers: false,
      onInbox: noop,
      onWorkflows: noop,
      onAutomations: noop,
      onPullRequests: noop,
      onCosts: noop,
      onSettings: noop,
      onComputers: noop,
    })}
    onCreate={noop}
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
