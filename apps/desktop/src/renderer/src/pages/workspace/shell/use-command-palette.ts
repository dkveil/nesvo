import { useCallback, useState } from 'react';
import type { PaletteMode } from '@/features/command-palette';

export function usePaletteState() {
  const [palette, setPalette] = useState<{
    mode: PaletteMode;
    returnFocus: HTMLElement | null;
  } | null>(null);
  const [historySearch, setHistorySearch] = useState<{
    query: string;
    returnFocus: HTMLElement | null;
  } | null>(null);
  const openHistorySearch = useCallback((query = '') => {
    const focused = document.activeElement;
    setHistorySearch(
      current =>
        current ?? {
          query: query.slice(0, 200),
          returnFocus: focused instanceof HTMLElement ? focused : null,
        },
    );
  }, []);
  const openPalette = useCallback((mode: PaletteMode) => {
    const focused = document.activeElement;
    setPalette(
      current =>
        current ?? {
          mode,
          returnFocus: focused instanceof HTMLElement ? focused : null,
        },
    );
  }, []);
  return {
    palette,
    setPalette,
    historySearch,
    setHistorySearch,
    openHistorySearch,
    openPalette,
  };
}
