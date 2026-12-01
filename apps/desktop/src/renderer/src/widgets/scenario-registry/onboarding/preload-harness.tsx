import { useEffect, useState, type ReactNode } from 'react';
import { defaultExperimentalFeatures, type DesktopApi } from '@nesvo/contracts';
import { saveExperimentalFeatures } from '@/features/feature-visibility/experimental-features-store';

type PreloadHarnessProps = {
  api: DesktopApi;
  children: ReactNode;
};

const swapPreload = (api: DesktopApi) => {
  const previous = Object.getOwnPropertyDescriptor(window, 'nesvo');
  Object.defineProperty(window, 'nesvo', { configurable: true, value: api });
  return () => {
    void saveExperimentalFeatures(defaultExperimentalFeatures);
    if (previous) Object.defineProperty(window, 'nesvo', previous);
  };
};

export const PreloadHarness = ({ api, children }: PreloadHarnessProps) => {
  const [restore] = useState(() => swapPreload(api));
  useEffect(() => restore, [restore]);
  return children;
};
