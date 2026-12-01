import { useEffect, useState } from 'react';
import type { ClaudeStatus, CodexStatus } from '@nesvo/contracts';
import type { Provider } from '@/entities/session';
import {
  defaultProfileKey,
  readNewSessionDefaults,
} from '@/features/new-thread/new-session-defaults';

type CatalogStatus = ClaudeStatus | CodexStatus | null;

type UseGroupModelCatalogParams = {
  hostId: string;
  groupId: string | undefined;
  provider: Provider | undefined;
  profileId: string | null | undefined;
};

type UseGroupModelCatalogResult = {
  checked: boolean;
  status: CatalogStatus;
};

export function useGroupModelCatalog({
  hostId,
  groupId,
  provider,
  profileId: chosenProfileId,
}: UseGroupModelCatalogParams): UseGroupModelCatalogResult {
  const profileId =
    chosenProfileId === undefined && provider
      ? readNewSessionDefaults().profileIds[defaultProfileKey(hostId, provider)]
      : chosenProfileId;
  const catalogKey = JSON.stringify([hostId, groupId, provider, profileId]);
  const [catalog, setCatalog] = useState<{
    key: string;
    status: CatalogStatus;
  }>();
  useEffect(() => {
    if (!groupId || !provider) return;
    let current = true;
    const read =
      provider === 'Codex'
        ? window.nesvo.codexStatus
        : window.nesvo.claudeStatus;
    void read(hostId, profileId ? { profileId } : undefined).then(
      status => {
        if (current)
          setCatalog({
            key: catalogKey,
            status:
              status.status === 'ready' && status.modelsCheckedAt
                ? status
                : null,
          });
      },
      () => {
        if (current) setCatalog({ key: catalogKey, status: null });
      },
    );
    return () => {
      current = false;
    };
  }, [catalogKey, groupId, hostId, profileId, provider]);
  const selected = catalog?.key === catalogKey ? catalog : undefined;
  return {
    checked: !!selected,
    status: selected?.status ?? null,
  };
}
