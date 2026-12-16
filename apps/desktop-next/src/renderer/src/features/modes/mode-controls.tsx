import { FULL_ACCESS_WARNING, type ProviderId } from '@nesvo/contracts-next';
import { StatusMessage } from '@/shared/ui/status-message';
import { FullAccessDialog } from './full-access-dialog';
import { ModePicker } from './mode-picker';
import type { ModeSelection } from './use-mode-selection';

export function ModeControls({
  provider,
  selection,
}: {
  provider: ProviderId;
  selection: ModeSelection;
}) {
  return (
    <>
      <ModePicker
        provider={provider}
        modes={selection.modes}
        value={selection.mode}
        onChange={selection.choose}
      />
      <FullAccessDialog selection={selection} />
    </>
  );
}

export function ModeNotices({ selection }: { selection: ModeSelection }) {
  if (selection.mode !== 'full-access' && !selection.error) return null;
  return (
    <div className="mb-2 space-y-2">
      {selection.mode === 'full-access' ? (
        <StatusMessage
          role="note"
          aria-label="Full access warning"
          variant="notice"
          tone="warning"
        >
          {FULL_ACCESS_WARNING}
        </StatusMessage>
      ) : null}
      {selection.error ? (
        <StatusMessage tone="error" className="px-3">
          {selection.error}
        </StatusMessage>
      ) : null}
    </div>
  );
}
