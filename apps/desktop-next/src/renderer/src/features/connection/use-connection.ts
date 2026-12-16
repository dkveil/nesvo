import { useEffect, useState } from 'react';
import type { ConnectionState } from '../../../../shared/connection.ts';

export const useConnection = () => {
  const [state, setState] = useState<ConnectionState>({ status: 'starting' });
  useEffect(() => {
    const unsubscribe = window.nesvoNext.connection.onChange(setState);
    void window.nesvoNext.connection.state().then(setState);
    return unsubscribe;
  }, []);
  const retry = async () => setState(await window.nesvoNext.connection.retry());
  return { state, retry };
};
