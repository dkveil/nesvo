import type { Provider } from '@nesvo/contracts';
import { useNow } from '@/shared/lib/use-now';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { StatusMessage } from '@/shared/ui/status-message';
import { Text } from '@/shared/ui/text';
import { RelativeTime } from '@/shared/ui/relative-time';

type NoticeProps = {
  provider: Provider;
  attachedAt: string;
  terminal: string | null;
  pending: boolean;
  disabled: boolean;
  onReturn: () => void;
};

const composerColumn = { maxWidth: 'var(--composer-max-width)' };

export function TerminalHandoffNotice({
  provider,
  attachedAt,
  terminal,
  pending,
  disabled,
  onReturn,
}: NoticeProps) {
  const now = useNow(60_000);
  return (
    <StatusMessage
      data-slot="terminal-handoff"
      variant="notice"
      className="mx-auto"
      style={composerColumn}
      title={
        <>
          Open in {terminal ?? 'a terminal'}
          <Text weight="normal" tone="muted">
            {' · '}
            <RelativeTime at={attachedAt} now={now} hint={false} />
          </Text>
        </>
      }
      actions={
        <Button
          size="sm"
          disabled={pending || disabled}
          aria-busy={pending || undefined}
          onClick={onReturn}
        >
          {pending ? 'Returning…' : 'Return to Nesvo'}
        </Button>
      }
    >
      Nesvo will not start turns here while you work in the terminal. Turns made
      there are not shown in this history; {provider} resumes from the latest
      state of the conversation on the next turn.
    </StatusMessage>
  );
}

type CommandDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  computerName: string;
  command: string;
  error: string;
  onConfirm: () => Promise<boolean>;
};

export function TerminalCommandDialog({
  open,
  onOpenChange,
  computerName,
  command,
  error,
  onConfirm,
}: CommandDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Open in terminal"
      description={`Run this command in a terminal on ${computerName}. Nesvo stops starting turns in this session until you return.`}
      confirmLabel="Copy and hand off"
      pendingLabel="Handing off…"
      tone="default"
      onConfirm={onConfirm}
    >
      <CodeBlock code={command} label="Shell" wrap />
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
    </ConfirmDialog>
  );
}
