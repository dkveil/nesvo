import type { ReactNode } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { IconButton } from '@/shared/ui/icon-button';

export function Composer({
  value,
  onChange,
  onSend,
  canSend,
  onStop,
  onCycleMode,
  toolbar,
}: {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  canSend: boolean;
  onStop?: (() => void) | null;
  onCycleMode?: () => void;
  toolbar?: ReactNode;
}) {
  return (
    <form
      data-slot="composer"
      className="glass-composer relative rounded-composer border px-3 pt-3 pb-2 transition-colors duration-base focus-within:border-input"
      onSubmit={event => {
        event.preventDefault();
        if (canSend) onSend();
      }}
    >
      <textarea
        aria-label="Message"
        value={value}
        rows={1}
        placeholder="Ask anything"
        className="block field-sizing-content max-h-48 min-h-11 w-full resize-none bg-transparent px-1 text-ui leading-5 text-foreground outline-none"
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Tab' && event.shiftKey && onCycleMode) {
            event.preventDefault();
            onCycleMode();
            return;
          }
          if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            if (canSend) onSend();
          }
        }}
      />
      <div className="flex min-w-0 items-center justify-between gap-3 pt-1">
        <div className="flex min-w-0 flex-1 items-center gap-1 text-2xs text-muted-foreground">
          {toolbar}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onStop ? (
            <Button type="button" variant="outline" size="sm" onClick={onStop}>
              <Square fill="currentColor" />
              Stop
            </Button>
          ) : null}
          <IconButton
            type="submit"
            label="Send message"
            shortcut="Enter"
            primary
            shape="round"
            disabled={!canSend}
          >
            <ArrowUp />
          </IconButton>
        </div>
      </div>
    </form>
  );
}
