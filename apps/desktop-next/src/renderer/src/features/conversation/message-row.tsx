import type {
  Approval,
  ApprovalDecision,
  Message,
} from '@nesvo/contracts-next';
import { MessageBubble } from '@/shared/ui/message-bubble';
import { StatusMessage } from '@/shared/ui/status-message';
import { ApprovalCard } from './approval-card';
import { AgentMarkdown } from './markdown';
import { ToolRow } from './tool-row';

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
        <article aria-label="Your message" className="flex flex-col items-end">
          <MessageBubble className="whitespace-pre-wrap [overflow-wrap:anywhere]">
            {message.text}
          </MessageBubble>
        </article>
      );
    case 'agent':
      return (
        <article
          aria-label="Agent message"
          aria-busy={message.streaming}
          data-streaming={message.streaming || undefined}
          className="min-w-0"
        >
          <AgentMarkdown text={message.text} />
        </article>
      );
    case 'tool':
      return <ToolRow message={message} />;
    case 'error':
      return (
        <article aria-label="Error">
          <StatusMessage
            role="none"
            variant="notice"
            tone="error"
            className="whitespace-pre-wrap"
          >
            {message.text}
          </StatusMessage>
        </article>
      );
    case 'notice':
      return (
        <article aria-label="Notice">
          <StatusMessage role="none" variant="meta">
            {message.text}
          </StatusMessage>
        </article>
      );
  }
}
