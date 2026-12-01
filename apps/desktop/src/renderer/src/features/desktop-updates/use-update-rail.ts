import type { DesktopUpdateStatus } from '@nesvo/contracts';
import { useDesktopUpdates } from './use-desktop-updates';

export type UpdateRailState = {
  status: DesktopUpdateStatus | null;
  error: string;
  onRestart: () => void;
  onOpenNotes: (url: string) => void;
};

export function useUpdateRail(): UpdateRailState {
  const api = window.nesvo.updates;
  const { status, error, run } = useDesktopUpdates(api);
  return {
    status,
    error,
    onRestart: () => run(api.restart),
    onOpenNotes: url => run(() => window.nesvo.openExternal(url)),
  };
}
