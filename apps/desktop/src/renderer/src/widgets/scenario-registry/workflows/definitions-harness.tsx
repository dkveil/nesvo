import { useMemo, useState, type ReactNode } from 'react';
import type { Computer } from '@nesvo/contracts';
import WorkflowDefinitions from '@/widgets/workflow-definitions';
import { localComputer } from '../fixtures/computers';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import type { CatalogSource } from './catalog-sources';

const noop = () => undefined;

type Props = {
  source: CatalogSource;
  computers?: Computer[];
  highlighted?: string[];
  disconnectAfterLoad?: boolean;
  dock?: (host: HTMLDivElement | null) => ReactNode;
};

export const DefinitionsHarness = ({
  source,
  computers = [localComputer()],
  highlighted = [],
  disconnectAfterLoad = false,
  dock,
}: Props) => {
  const [offline, setOffline] = useState(false);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const api = useMemo(
    () => ({
      listDefinitions: async () => {
        const catalog = await source();
        if (disconnectAfterLoad) queueMicrotask(() => setOffline(true));
        return catalog;
      },
    }),
    [source, disconnectAfterLoad],
  );
  const visible = offline
    ? computers.map(computer => ({
        ...computer,
        status: 'disconnected' as const,
      }))
    : computers;
  return (
    <div
      ref={setHost}
      className="relative flex min-h-0 min-w-0 flex-1 overflow-x-clip"
    >
      <WorkflowDefinitions
        computers={visible}
        hostId={computers[0]?.id ?? 'local'}
        directory={PROJECT_DIRECTORY}
        api={api}
        highlighted={highlighted}
        onEdit={noop}
        onFlows={noop}
        onCreate={noop}
        onShare={noop}
      />
      {dock?.(host)}
    </div>
  );
};
