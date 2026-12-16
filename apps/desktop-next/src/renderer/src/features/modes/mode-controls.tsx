import { FULL_ACCESS_WARNING, type ProviderId } from '@nesvo/contracts-next';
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
  return (
    <>
      {selection.mode === 'full-access' ? (
        <p
          role="note"
          aria-label="Full access warning"
          className="mb-2 rounded-md border border-destructive/40 px-3 py-2 text-xs text-error-foreground"
        >
          {FULL_ACCESS_WARNING}
        </p>
      ) : null}
      {selection.error ? (
        <p role="alert" className="mb-2 text-sm text-error-foreground">
          {selection.error}
        </p>
      ) : null}
    </>
  );
}
