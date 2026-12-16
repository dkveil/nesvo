import { useEffect, useRef, useState } from 'react';
import type {
  ModelCatalog,
  ProviderId,
  ProviderStatus,
} from '@nesvo/contracts-next';
import { errorMessage } from '@/features/workspace/use-workspace';

type CatalogState =
  | { status: 'ready'; catalog: ModelCatalog }
  | { status: 'error'; message: string };

export const useProviders = (provider: ProviderId) => {
  const [statuses, setStatuses] = useState<ProviderStatus[] | null>(null);
  const [catalogs, setCatalogs] = useState<
    Partial<Record<ProviderId, CatalogState>>
  >({});
  const requested = useRef(new Set<ProviderId>());
  useEffect(() => {
    let active = true;
    void window.nesvoNext.providers.status({}).then(
      result => active && setStatuses(result.providers),
      () => active && setStatuses([]),
    );
    return () => {
      active = false;
    };
  }, []);
  const status = statuses?.find(entry => entry.provider === provider) ?? null;
  const ready = status?.state === 'ready';
  useEffect(() => {
    if (!ready || requested.current.has(provider)) return;
    requested.current.add(provider);
    void window.nesvoNext.providers.catalog({ provider }).then(
      catalog =>
        setCatalogs(current => ({
          ...current,
          [provider]: { status: 'ready', catalog },
        })),
      (error: unknown) =>
        setCatalogs(current => ({
          ...current,
          [provider]: { status: 'error', message: errorMessage(error) },
        })),
    );
  }, [provider, ready]);
  return { statuses, status, catalog: catalogs[provider] ?? null };
};
