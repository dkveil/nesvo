import { CostsView } from '@/widgets/costs';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type CostsPaneProps = {
  store: WorkspaceStore;
  selectedHostId: string;
  showBudgets: boolean;
  select: (id: string, targetId?: string) => void;
};

export function CostsPane({
  store,
  selectedHostId,
  showBudgets,
  select,
}: CostsPaneProps) {
  return (
    <CostsView
      api={window.nesvo}
      computers={store.computers}
      sessions={store.sessions}
      initialHostId={selectedHostId}
      showBudgets={showBudgets}
      groupsByHost={store.groupLists}
      onSession={select}
    />
  );
}
