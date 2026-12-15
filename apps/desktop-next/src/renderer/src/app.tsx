import { ConnectionError } from '@/features/connection/connection-error';
import { useConnection } from '@/features/connection/use-connection';

export function App() {
  const { state, retry } = useConnection();
  if (state.status === 'unavailable')
    return (
      <ConnectionError reason={state.reason} onRetry={() => void retry()} />
    );
  if (state.status === 'starting')
    return (
      <main className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Connecting to the host…
      </main>
    );
  return (
    <main className="flex h-full items-center justify-center text-sm text-muted-foreground">
      Connected to the host (schema version {state.health.schemaVersion})
    </main>
  );
}
