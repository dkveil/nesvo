import type {
  Approval,
  ApprovalDecision,
  Message,
} from '@nesvo/contracts-next';
import { CheckIcon, LoaderIcon, XIcon } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { ApprovalCard } from './approval-card';
import { AgentMarkdown } from './markdown';

const TOOL_ICON = {
  running: (
    <LoaderIcon aria-label="Running" className="size-3.5 animate-spin" />
  ),
  completed: <CheckIcon aria-label="Completed" className="size-3.5" />,
  failed: (
    <XIcon aria-label="Failed" className="size-3.5 text-error-foreground" />
  ),
};

export function MessageRow({
  message,
  onDecide,
}: {
  message: Message;
  onDecide: (
    approval: Approval,
    decision: ApprovalDecision,
  ) => Promise<unknown>;
}) {
  switch (message.kind) {
    case 'approval':
      return message.approval ? (
        <ApprovalCard approval={message.approval} onDecide={onDecide} />
      ) : null;
    case 'operator':
      return (
        <article aria-label="Your message" className="flex justify-end">
          <p className="max-w-[80%] rounded-lg bg-secondary px-3 py-2 text-sm whitespace-pre-wrap">
            {message.text}
          </p>
        </article>
      );
    case 'agent':
      return (
        <article
          aria-label="Agent message"
          aria-busy={message.streaming}
          data-streaming={message.streaming || undefined}
        >
          <AgentMarkdown text={message.text} />
        </article>
      );
    case 'tool':
      return (
        <article
          aria-label="Tool activity"
          data-tool-status={message.toolStatus ?? undefined}
          className="flex items-center gap-2 rounded-md border px-2 py-1 font-mono text-xs text-muted-foreground"
        >
          {message.toolStatus ? TOOL_ICON[message.toolStatus] : null}
          <span className="font-medium text-foreground">
            {message.toolName}
          </span>
          <span className="truncate">{message.text}</span>
        </article>
      );
    case 'error':
      return (
        <article
          aria-label="Error"
          className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-error-foreground"
        >
          {message.text}
        </article>
      );
    case 'notice':
      return (
        <article
          aria-label="Notice"
          className={cn('text-center text-xs text-muted-foreground')}
        >
          {message.text}
        </article>
      );
  }
}
