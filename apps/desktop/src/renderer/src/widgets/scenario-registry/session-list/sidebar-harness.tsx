import { useState, type ComponentProps } from 'react';
import type { SessionFilter } from '@/entities/session';
import { SessionSidebar } from '@/widgets/session-sidebar';
import { navigationDestinations } from '@/widgets/navigation-rail/navigation-destinations';
import { localComputer } from '../fixtures/computers';

type SidebarHarnessProps = Partial<ComponentProps<typeof SessionSidebar>> &
  Pick<ComponentProps<typeof SessionSidebar>, 'sessions'>;

const noop = () => undefined;

export const SidebarHarness = ({
  filter: initialFilter = 'all',
  selectedId: initialSelectedId = '',
  computers = [localComputer()],
  ...props
}: SidebarHarnessProps) => {
  const [filter, setFilter] = useState<SessionFilter>(initialFilter);
  const [selectedId, setSelectedId] = useState(initialSelectedId);
  return (
    <SessionSidebar
      workflowRuns={[]}
      computers={computers}
      destinations={navigationDestinations({
        isVisible: () => true,
        current: null,
        pendingActions: 0,
        hostName: computers[0]?.name ?? 'Local',
        multipleComputers: computers.length > 1,
        onInbox: noop,
        onWorkflows: noop,
        onSettings: noop,
        onComputers: noop,
      })}
      onSearchHistory={noop}
      onInbox={noop}
      onCreate={noop}
      onCollapse={noop}
      onSelect={setSelectedId}
      selectedId={selectedId}
      filter={filter}
      onFilterChange={setFilter}
      {...props}
    />
  );
};
