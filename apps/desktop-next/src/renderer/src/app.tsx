import { ConnectionError } from '@/features/connection/connection-error';
import { Connecting } from '@/features/connection/connecting';
import { useConnection } from '@/features/connection/use-connection';
import { WorkspaceView } from '@/features/workspace/workspace';
import { TooltipProvider } from '@/shared/ui/tooltip';

export function App() {
  const { state, retry } = useConnection();
  return (
    <TooltipProvider>
      {state.status === 'unavailable' ? (
        <ConnectionError reason={state.reason} onRetry={() => void retry()} />
      ) : state.status === 'starting' ? (
        <Connecting />
      ) : (
        <WorkspaceView key={state.health.startedAt} />
      )}
    </TooltipProvider>
  );
}
