import type { ReactNode } from 'react';
import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Textarea } from '@/shared/ui/textarea';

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
      className="rounded-xl border bg-card p-2"
      onSubmit={event => {
        event.preventDefault();
        if (canSend) onSend();
      }}
    >
      <Textarea
        aria-label="Message"
        value={value}
        rows={3}
        placeholder="Ask about this folder"
        className="border-0 focus-visible:ring-0"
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
      <div className="flex items-center gap-2">
        <div className="mr-auto flex items-center">{toolbar}</div>
        {onStop ? (
          <Button type="button" variant="outline" size="sm" onClick={onStop}>
            <SquareIcon />
            Stop
          </Button>
        ) : null}
        <Button
          type="submit"
          size="sm"
          aria-label="Send message"
          disabled={!canSend}
        >
          <ArrowUpIcon />
          Send
        </Button>
      </div>
    </form>
  );
}
