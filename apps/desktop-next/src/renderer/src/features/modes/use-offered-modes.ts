import { useEffect, useState } from 'react';
import {
  DEFAULT_SESSION_MODE,
  type ProviderId,
  type SessionMode,
} from '@nesvo/contracts-next';

export const useOfferedModes = (provider: ProviderId) => {
  const [modes, setModes] = useState<SessionMode[]>([DEFAULT_SESSION_MODE]);
  useEffect(() => {
    let active = true;
    void window.nesvoNext.providers.modes({ provider }).then(
      result => active && setModes(result.modes),
      () => active && setModes([DEFAULT_SESSION_MODE]),
    );
    return () => {
      active = false;
    };
  }, [provider]);
  return modes;
};
