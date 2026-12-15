import { ConnectionError } from '@/features/connection/connection-error';
import { useConnection } from '@/features/connection/use-connection';
import { WorkspaceView } from '@/features/workspace/workspace';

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
  return <WorkspaceView key={state.health.startedAt} />;
}
