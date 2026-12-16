import type { Message } from '@nesvo/contracts-next';
import { CircleAlert, Wrench } from 'lucide-react';
import { CodeBlock } from '@/shared/ui/code-block';
import { Disclosure } from '@/shared/ui/disclosure';
import { Spinner } from '@/shared/ui/spinner';
import { Text } from '@/shared/ui/text';

export function ToolRow({ message }: { message: Message }) {
  const status = message.toolStatus;
  const failed = status === 'failed';
  return (
    <article
      aria-label="Tool activity"
      data-tool-status={status ?? undefined}
      className="min-w-0"
    >
      <Disclosure
        icon={
          status === 'running' ? (
            <Spinner className="size-3 text-current" />
          ) : failed ? (
            <CircleAlert className="text-error-foreground" />
          ) : (
            <Wrench />
          )
        }
        title={
          <>
            <span className="shrink-0 font-medium">{message.toolName}</span>
            <span className="min-w-0 truncate font-mono text-2xs">
              {message.text}
            </span>
          </>
        }
        meta={
          status === 'running' ? (
            <Text>Running</Text>
          ) : failed ? (
            <Text tone="error">Failed</Text>
          ) : undefined
        }
        contentClassName="pt-1 pb-2 pl-10"
      >
        <CodeBlock code={message.text} wrap maxHeightClassName="max-h-60" />
      </Disclosure>
    </article>
  );
}
