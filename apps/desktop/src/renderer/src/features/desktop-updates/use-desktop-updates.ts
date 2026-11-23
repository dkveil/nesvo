import { useEffect, useState } from 'react';
import type { DesktopUpdateStatus, DesktopUpdatesApi } from '@nesvo/contracts';

export function useDesktopUpdates(api: DesktopUpdatesApi) {
  const [status, setStatus] = useState<DesktopUpdateStatus | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    let received = false;
    const unsubscribe = api.subscribe(value => {
      received = true;
      setStatus(value);
    });
    void api.status().then(
      value => {
        if (active && !received) setStatus(value);
      },
      () => {
        if (active && !received) setError('The update status is unavailable.');
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [api]);
  const run = (action: () => Promise<void>) => {
    setError('');
    void action().catch(() =>
      setError('The update action could not be completed.'),
    );
  };
  return { status, error, run };
}
