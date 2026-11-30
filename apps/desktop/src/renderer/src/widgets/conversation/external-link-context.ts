import { createContext } from 'react';

export function openExternalInHost(url: string) {
  void window.nesvo?.openExternal(url)?.catch(() => undefined);
}

export const ExternalLinkContext =
  createContext<(url: string) => void>(openExternalInHost);
