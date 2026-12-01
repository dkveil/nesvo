import { ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';
import { Toolbar } from '@/shared/ui/panel';
import { ListGroup } from '@/shared/ui/list-group';
import { useState } from 'react';
import type { PullRequestThread } from '@nesvo/contracts';
import { MessageSquareShare } from 'lucide-react';
import { RelativeTime } from '@/shared/ui/relative-time';
import { MessageBody } from '@/widgets/conversation/message-body';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { ActionFeedback } from './action-feedback';
import { CommentBox } from './comment-box';
import { DisabledHint } from '@/shared/ui/disabled-hint';
import { isActionLocked, type ActionState } from './use-pull-request-actions';

type ThreadCardProps = {
  thread: PullRequestThread;
  now: number;
  showLocation: boolean;
  blockedReason: string;
  sendReason: string;
  replyState: ActionState | undefined;
  resolveState: ActionState | undefined;
  onReply: (body: string) => Promise<boolean>;
  onReplyEdit: () => void;
  onResolve: (resolved: boolean) => void;
  onSend: () => void;
};

export function ThreadCard({
  thread,
  now,
  showLocation,
  blockedReason,
  sendReason,
  replyState,
  resolveState,
  onReply,
  onReplyEdit,
  onResolve,
  onSend,
}: ThreadCardProps) {
  const [open, setOpen] = useState(!thread.isResolved);
  const [replying, setReplying] = useState(false);
  const [body, setBody] = useState('');
  const first = thread.comments[0];
  const resolving = resolveState?.status === 'pending';
  const resolveLocked = isActionLocked(resolveState);
  const submitReply = async () => {
    if (!(await onReply(body.trim()))) return;
    setBody('');
    setReplying(false);
  };
  return (
    <article
      aria-label={`Review thread on ${thread.path}${thread.line ? ` line ${thread.line}` : ''}`}
      data-thread-id={thread.id}
    >
      <Disclosure
        open={open}
        onOpenChange={setOpen}
        contentClassName="p-0 pl-7"
        title={
          <span className="flex min-w-0 items-center gap-1.5">
            <Text className="shrink-0" weight="medium">
              {first?.author?.login ?? 'unknown'}
            </Text>
            {showLocation && (
              <Text className="min-w-0 truncate" size="2xs" tone="muted" mono>
                {thread.path}
                {thread.line ? `:${thread.line}` : ''}
              </Text>
            )}
            {!open && first && (
              <Text className="min-w-0 flex-1 truncate" tone="muted">
                {first.body}
              </Text>
            )}
          </span>
        }
        meta={
          (thread.isOutdated ||
            thread.isResolved ||
            thread.comments.length > 1) && (
            <span className="flex items-center gap-1.5">
              {thread.isOutdated && (
                <Badge tone="warning" size="xs">
                  Outdated
                </Badge>
              )}
              {thread.isResolved && <Badge size="xs">Resolved</Badge>}
              {thread.comments.length > 1 &&
                `${thread.comments.length} comments`}
            </span>
          )
        }
      >
        <ListGroup as="ol">
          {thread.comments.map(comment => (
            <ListItem key={comment.id} className="py-2 pr-3">
              <Text
                as="div"
                size="xs"
                tone="muted"
                className="mb-1 flex items-center gap-2"
              >
                <Text weight="medium" tone="default">
                  {comment.author?.login ?? 'unknown'}
                </Text>
                <RelativeTime at={comment.createdAt} now={now} />
              </Text>
              <Text as="div" size="xs" tone="default" relaxed>
                <MessageBody body={comment.body} />
              </Text>
            </ListItem>
          ))}
        </ListGroup>
        {replying ? (
          <CommentBox
            label="Reply"
            placeholder="Reply to this thread"
            value={body}
            onChange={value => {
              setBody(value);
              onReplyEdit();
            }}
            submitLabel="Reply"
            canSubmit={!!body.trim()}
            state={replyState}
            blockedReason={blockedReason}
            onSubmit={() => void submitReply()}
            onCancel={() => setReplying(false)}
            autoFocus
            className="my-2 mr-2"
          />
        ) : (
          <Toolbar
            label="Thread actions"
            bordered={false}
            className="flex-wrap px-0"
          >
            {thread.viewerCanReply && (
              <DisabledHint reason={blockedReason}>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={!!blockedReason}
                  onClick={() => setReplying(true)}
                >
                  Reply
                </Button>
              </DisabledHint>
            )}
            {thread.viewerCanResolve && (
              <DisabledHint reason={blockedReason}>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={!!blockedReason || resolveLocked}
                  onClick={() => onResolve(!thread.isResolved)}
                >
                  {resolving
                    ? thread.isResolved
                      ? 'Reopening…'
                      : 'Resolving…'
                    : thread.isResolved
                      ? 'Unresolve'
                      : 'Resolve'}
                </Button>
              </DisabledHint>
            )}
            <DisabledHint
              reason={sendReason}
              hint="Put this thread into the session composer"
            >
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={!!sendReason}
                onClick={onSend}
              >
                <MessageSquareShare />
                Send to session
              </Button>
            </DisabledHint>
            <ActionFeedback state={resolveState} className="ml-1" />
            {replyState?.status === 'success' && (
              <ActionFeedback state={replyState} className="ml-1" />
            )}
          </Toolbar>
        )}
      </Disclosure>
    </article>
  );
}
