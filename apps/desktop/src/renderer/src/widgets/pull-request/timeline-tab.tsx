import { Text } from '@/shared/ui/text';
import { ListGroup } from '@/shared/ui/list-group';
import { ListItem } from '@/shared/ui/list';
import { HelperText } from '@/shared/ui/helper-text';
import { RelativeTime } from '@/shared/ui/relative-time';
import { Toolbar } from '@/shared/ui/panel';
import { InlineCode } from '@/shared/ui/inline-code';
import type { Tone } from '@/entities/status/tone';
import { useRef, useState } from 'react';
import type { PullRequest, PullRequestTimelineItem } from '@nesvo/contracts';
import {
  GitCommitHorizontal,
  MessageSquare,
  MessageSquareShare,
  Reply,
} from 'lucide-react';
import { shortSha } from '@/entities/pull-request';
import { MessageBody } from '@/widgets/conversation/message-body';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { ListRow } from '@/shared/ui/list-row';
import { CommentBox } from './comment-box';
import { DisabledHint } from '@/shared/ui/disabled-hint';
import { replyQuote, type TimelineDiscussion } from './session-prompt';
import { isActionLocked, type ActionState } from './use-pull-request-actions';

type ReviewState = Extract<
  PullRequestTimelineItem,
  { kind: 'review' }
>['state'];

const REVIEW_STATE_LABELS: Record<ReviewState, string> = {
  approved: 'Approved',
  'changes-requested': 'Requested changes',
  commented: 'Reviewed',
  dismissed: 'Dismissed',
  pending: 'Pending',
};

type TimelineTabProps = {
  pullRequest: PullRequest;
  now: number;
  blockedReason: string;
  sendReason: string;
  commentState: ActionState | undefined;
  onComment: (body: string) => Promise<boolean>;
  onCommentEdit: () => void;
  onSend: (item: TimelineDiscussion) => void;
};

const REVIEW_STATE_TONES: Record<ReviewState, Tone> = {
  approved: 'success',
  'changes-requested': 'error',
  commented: 'neutral',
  dismissed: 'neutral',
  pending: 'neutral',
};

const itemKey = (item: PullRequestTimelineItem) =>
  item.kind === 'commit' ? `commit:${item.oid}` : `${item.kind}:${item.id}`;

type TimelineEntryProps = {
  item: PullRequestTimelineItem;
  now: number;
  replyReason: string;
  sendReason: string;
  onReply: (item: TimelineDiscussion) => void;
  onSend: (item: TimelineDiscussion) => void;
};

function TimelineEntry({
  item,
  now,
  replyReason,
  sendReason,
  onReply,
  onSend,
}: TimelineEntryProps) {
  if (item.kind === 'commit')
    return (
      <ListItem>
        <ListRow
          leading={<GitCommitHorizontal />}
          title={
            <>
              <InlineCode>{shortSha(item.oid)}</InlineCode> {item.headline}
            </>
          }
          trailing={
            <>
              <span className="max-w-24 truncate">{item.author}</span>
              <RelativeTime at={item.createdAt} now={now} />
            </>
          }
        />
      </ListItem>
    );
  const author = item.author?.login ?? 'unknown';
  return (
    <ListItem>
      <ListRow
        leading={<MessageSquare aria-hidden="true" />}
        title={
          <span className="flex min-w-0 items-center gap-2">
            <Text weight="medium" className="min-w-0 truncate">
              {author}
            </Text>
            {item.author?.isBot && (
              <Badge size="xs" appearance="outline">
                bot
              </Badge>
            )}
            {item.kind === 'review' && (
              <Badge size="xs" tone={REVIEW_STATE_TONES[item.state]}>
                {REVIEW_STATE_LABELS[item.state]}
              </Badge>
            )}
          </span>
        }
        trailing={<RelativeTime at={item.createdAt} now={now} />}
      />
      {item.body.trim() ? (
        <>
          <Text as="div" size="xs" relaxed className="px-3 pt-2">
            <MessageBody body={item.body} />
          </Text>
          <Toolbar
            label="Discussion actions"
            bordered={false}
            className="flex-wrap"
          >
            <DisabledHint
              reason={replyReason}
              hint="Quote this in a new comment"
            >
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={!!replyReason}
                onClick={() => onReply(item)}
              >
                <Reply />
                Reply
              </Button>
            </DisabledHint>
            <DisabledHint
              reason={sendReason}
              hint="Put this into the session composer"
            >
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={!!sendReason}
                onClick={() => onSend(item)}
              >
                <MessageSquareShare />
                Send to session
              </Button>
            </DisabledHint>
          </Toolbar>
        </>
      ) : (
        <HelperText className="px-3 py-2">No comment.</HelperText>
      )}
    </ListItem>
  );
}

export function TimelineTab({
  pullRequest,
  now,
  blockedReason,
  sendReason,
  commentState,
  onComment,
  onCommentEdit,
  onSend,
}: TimelineTabProps) {
  const [body, setBody] = useState('');
  const composer = useRef<HTMLTextAreaElement>(null);
  const replyReason =
    blockedReason ||
    (isActionLocked(commentState)
      ? 'Wait until the current comment is settled.'
      : '');
  const items = [...pullRequest.timeline].sort((left, right) =>
    left.createdAt.localeCompare(right.createdAt),
  );
  const submit = async () => {
    if (await onComment(body.trim())) setBody('');
  };
  const reply = (item: TimelineDiscussion) => {
    const quoted = replyQuote(item);
    const next = body.trim()
      ? `${body.trimEnd()}

${quoted}`
      : quoted;
    setBody(next);
    onCommentEdit();
    requestAnimationFrame(() => {
      const field = composer.current;
      if (!field) return;
      field.focus();
      field.setSelectionRange(next.length, next.length);
      field.scrollIntoView({
        block: 'nearest',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
      });
    });
  };
  return (
    <div className="space-y-3 px-4 py-4">
      {items.length > 0 ? (
        <ListGroup as="ol" aria-label="Timeline">
          {items.map(item => (
            <TimelineEntry
              key={itemKey(item)}
              item={item}
              now={now}
              replyReason={replyReason}
              sendReason={sendReason}
              onReply={reply}
              onSend={onSend}
            />
          ))}
        </ListGroup>
      ) : (
        <EmptyState size="sm" icon={MessageSquare} title="No activity yet." />
      )}
      <CommentBox
        label="Comment"
        placeholder="Add a comment"
        value={body}
        onChange={value => {
          setBody(value);
          onCommentEdit();
        }}
        submitLabel="Comment"
        canSubmit={!!body.trim()}
        state={commentState}
        blockedReason={blockedReason}
        onSubmit={() => void submit()}
        textareaRef={composer}
      />
    </div>
  );
}
