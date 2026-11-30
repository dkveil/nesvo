import type { FeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import {
  CommandPalette,
  type PaletteCommand,
  type PaletteMode,
} from '@/features/command-palette';
import { paletteSessions, visibleCommands } from '../workspace-commands';
import type { Dispatch, SetStateAction } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import type { SessionFilterKeys } from '@/entities/session';

type WorkspaceCommandPaletteProps = {
  isFeatureVisible: FeatureVisibility;
  palette: {
    mode: PaletteMode;
    returnFocus: HTMLElement | null;
  } | null;
  paletteCommands: () => PaletteCommand[];
  store: WorkspaceStore;
  filterKeys: SessionFilterKeys;
  paletteSessionActions: (key: string) => PaletteCommand[];
  goToSession: (key: string) => void;
  setPalette: Dispatch<
    SetStateAction<{
      mode: PaletteMode;
      returnFocus: HTMLElement | null;
    } | null>
  >;
};

export function WorkspaceCommandPalette({
  isFeatureVisible,
  palette,
  paletteCommands,
  store,
  filterKeys,
  paletteSessionActions,
  goToSession,
  setPalette,
}: WorkspaceCommandPaletteProps) {
  return (
    <>
      {' '}
      {palette && (
        <CommandPalette
          initialMode={palette.mode}
          returnFocus={palette.returnFocus}
          commands={visibleCommands(paletteCommands(), isFeatureVisible)}
          sessions={paletteSessions(
            store.sessions,
            store.computers,
            store.groups,
            filterKeys,
          )}
          sessionActions={key =>
            visibleCommands(paletteSessionActions(key), isFeatureVisible)
          }
          onOpenSession={goToSession}
          onClose={() => setPalette(null)}
        />
      )}
    </>
  );
}
