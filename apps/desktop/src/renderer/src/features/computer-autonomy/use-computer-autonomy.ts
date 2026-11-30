import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  computerAutonomySchema,
  type Computer,
  type ComputerAutonomy,
  type ComputerAutonomyInput,
} from '@nesvo/contracts';

const storageKey = 'nesvo.computer-autonomy.last-known';
type Known = Record<string, ComputerAutonomy>;

function readKnown(): Known {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(storageKey) ?? '{}',
    );
    if (!stored || typeof stored !== 'object') return {};
    return Object.fromEntries(
      Object.entries(stored).flatMap(([hostId, value]) => {
        const parsed = computerAutonomySchema.safeParse(value);
        return parsed.success ? [[hostId, parsed.data]] : [];
      }),
    );
  } catch {
    return {};
  }
}

export type AutonomyView = { autonomy: ComputerAutonomy; live: boolean };

export function useComputerAutonomy(computers: Computer[]) {
  const [known, setKnown] = useState<Known>(readKnown);
  const [resolutions, setResolutions] = useState(0);
  const ready = useMemo(
    () =>
      computers
        .filter(
          computer =>
            computer.status === 'connected' &&
            computer.capabilities.includes('computer-autonomy'),
        )
        .map(computer => computer.id),
    [computers],
  );
  const readyKey = ready.join('|');
  const remember = useCallback((hostId: string, autonomy: ComputerAutonomy) => {
    setKnown(current => {
      const next = { ...current, [hostId]: autonomy };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        return next;
      }
      return next;
    });
  }, []);
  useEffect(() => {
    let current = true;
    for (const hostId of readyKey ? readyKey.split('|') : [])
      void window.nesvo.computerAutonomy({ action: 'read' }, hostId).then(
        result => {
          if (current) remember(hostId, result.autonomy);
        },
        () => undefined,
      );
    return () => {
      current = false;
    };
  }, [readyKey, remember]);
  useEffect(
    () =>
      window.nesvo.subscribe(event => {
        if (event.type === 'computer-autonomy-changed')
          remember(event.hostId, event.autonomy);
        if (event.type === 'autonomy-resolution-recorded')
          setResolutions(count => count + 1);
      }),
    [remember],
  );
  const execute = useCallback(
    async (hostId: string, input: ComputerAutonomyInput) => {
      const result = await window.nesvo.computerAutonomy(input, hostId);
      remember(hostId, result.autonomy);
      return result;
    },
    [remember],
  );
  const view = useCallback(
    (hostId: string): AutonomyView | null => {
      const autonomy = known[hostId];
      return autonomy ? { autonomy, live: ready.includes(hostId) } : null;
    },
    [known, ready],
  );
  return {
    view,
    execute,
    resolutions,
    supported: (hostId: string) => ready.includes(hostId),
  };
}

export type ComputerAutonomyController = ReturnType<typeof useComputerAutonomy>;

export function chooseAutonomyFolder() {
  return window.nesvo.chooseDirectory();
}
