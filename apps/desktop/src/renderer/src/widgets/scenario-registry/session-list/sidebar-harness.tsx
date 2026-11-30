import { useState, type ComponentProps } from 'react';
import type { SessionFilter } from '@/entities/session';
import { SessionSidebar } from '@/widgets/session-sidebar';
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
      hostName={computers[0]?.name ?? 'Local'}
      onComputers={noop}
      onSettings={noop}
      pendingActions={0}
      inbox={false}
      workflows={false}
      onSearchHistory={noop}
      onInbox={noop}
      onWorkflows={noop}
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
