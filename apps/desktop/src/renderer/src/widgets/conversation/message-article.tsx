import { memo, useEffect, useRef, useState } from 'react';
import { type MessageAttachment } from '@nesvo/contracts';
import { statusLabels, type Provider, type Session } from '@/entities/session';
import { Badge } from '@/shared/ui/badge';
import { SkillChip } from '@/entities/skill/skill-chip';
import { MessageAttachments } from '@/features/attach-files/attachment-tray';
import { InlineAttachment } from '@/features/attach-files/inline-attachment';
import { CodeCommentCards } from '@/features/code-comments/code-comment-card';
import { Separator } from '@/shared/ui/separator';
import { StatusMessage } from '@/shared/ui/status-message';
import { isShownInText } from './attachment-markers';
import {
  MessageActions,
  MessageBubble,
  MessageFrame,
} from '@/shared/ui/message-bubble';
import { CopyButton } from '@/shared/ui/copy-button';
import { Text } from '@/shared/ui/text';
import { interruptionLabels } from './interruption-labels';
import { failureTitle } from './failure-notice-copy';
import { isLongPrompt } from './long-prompt';
import { MessageBody } from './message-body';
import {
  SessionActivity,
  type SessionActivityProps,
} from '@/widgets/session-activity';

type Message = Session['messages'][number];

const renderInlineAttachment = (attachment: MessageAttachment) => (
  <InlineAttachment attachment={attachment} />
);

const attachmentsKey = (message: Message) =>
  message.attachments?.map(item => `${item.id}@${item.offset ?? ''}`).join();

const codeCommentsKey = (message: Message) =>
  message.codeComments?.map(item => item.id).join();

type MessageArticleProps = {
  message: Message;
  provider: Provider;
  actor?: string;
  displayBody?: string;
  live: boolean;
  deferred: boolean;
  suppressBody: boolean;
  activity: SessionActivityProps | null;
  showInterruption: boolean;
  selectionChange: string | undefined;
  threadStart: boolean;
  compacted: boolean;
};

const failureKey = (message: Message) =>
  message.failureCause ? JSON.stringify(message.failureCause) : '';

function sameRenderedMessage(previous: Message, next: Message) {
  return (
    previous === next ||
    (previous.id === next.id &&
      previous.author === next.author &&
      previous.origin === next.origin &&
      previous.body === next.body &&
      previous.state === next.state &&
      previous.completedAt === next.completedAt &&
      previous.costWarning === next.costWarning &&
      previous.usageWarning === next.usageWarning &&
      previous.browserUnavailable === next.browserUnavailable &&
      previous.skillId === next.skillId &&
      previous.skillHash === next.skillHash &&
      attachmentsKey(previous) === attachmentsKey(next) &&
      codeCommentsKey(previous) === codeCommentsKey(next) &&
      previous.interruption?.reason === next.interruption?.reason &&
      failureKey(previous) === failureKey(next) &&
      JSON.stringify(previous.skill) === JSON.stringify(next.skill))
  );
}

function sameActivity(
  left: SessionActivityProps | null,
  right: SessionActivityProps | null,
) {
  return (
    left === right ||
    (left !== null &&
      right !== null &&
      left.runId === right.runId &&
      left.startedAt === right.startedAt &&
      left.completedAt === right.completedAt &&
      left.status === right.status &&
      left.live === right.live &&
      left.waiting === right.waiting &&
      left.offline === right.offline &&
      left.truncated === right.truncated &&
      (left.items === right.items ||
        (left.items.length === right.items.length &&
          left.items.every((item, index) => {
            const next = right.items[index]!;
            return (
              item === next ||
              (item.id === next.id &&
                item.status === next.status &&
                item.title === next.title &&
                item.kind === next.kind &&
                item.startedAt === next.startedAt &&
                item.completedAt === next.completedAt &&
                item.detail === next.detail &&
                item.output === next.output &&
                item.truncated === next.truncated &&
                item.paths.length === next.paths.length &&
                item.paths.every(
                  (path, pathIndex) => path === next.paths[pathIndex],
                ))
            );
          }))))
  );
}

function sameArticle(previous: MessageArticleProps, next: MessageArticleProps) {
  return (
    sameActivity(previous.activity, next.activity) &&
    previous.provider === next.provider &&
    previous.actor === next.actor &&
    previous.displayBody === next.displayBody &&
    previous.live === next.live &&
    previous.suppressBody === next.suppressBody &&
    previous.deferred === next.deferred &&
    previous.showInterruption === next.showInterruption &&
    previous.selectionChange === next.selectionChange &&
    previous.threadStart === next.threadStart &&
    previous.compacted === next.compacted &&
    sameRenderedMessage(previous.message, next.message)
  );
}

export const MessageArticle = memo(function MessageArticle({
  message,
  provider,
  actor,
  displayBody,
  live,
  deferred,
  suppressBody,
  activity,
  showInterruption,
  selectionChange,
  threadStart,
  compacted,
}: MessageArticleProps) {
  const article = useRef<HTMLElement>(null);
  const [visited, setVisited] = useState(!deferred);
  useEffect(() => {
    if (!deferred || visited || !article.current) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setVisited(true);
          observer.disconnect();
        }
      },
      {
        root: article.current.closest('[data-slot="scroll-area-viewport"]'),
        rootMargin: '300px 0px',
      },
    );
    observer.observe(article.current);
    return () => observer.disconnect();
  }, [deferred, visited]);
  const visibleContent = !deferred || visited;
  const showSkill =
    message.author === 'operator' && !!(message.skill || message.skillId);
  const showState =
    message.author === 'agent' && message.state !== 'completed' && !activity;
  const stripAttachments = (message.attachments ?? []).filter(
    attachment => !isShownInText(message.body, attachment),
  );
  return (
    <>
      {compacted && <Separator label="Conversation compacted" />}
      {threadStart && <Separator label="Session restarted" />}
      {selectionChange && <Separator label={selectionChange} />}
      <MessageFrame
        ref={article}
        id={`message-${message.id}`}
        data-message-id={message.id}
        aria-label={actor ?? (message.author === 'operator' ? 'You' : provider)}
        data-author={message.author}
        aria-busy={live || undefined}
        operator={message.author === 'operator'}
        deferred={deferred}
      >
        {visibleContent ? (
          <>
            {(actor || showSkill || showState) && (
              <Text
                as="div"
                size="xs"
                className="flex max-w-full items-center gap-2"
              >
                {actor && (
                  <Text tone="muted">
                    {actor}
                    {message.steering ? ' · Steered' : ''}
                  </Text>
                )}
                {showSkill && (
                  <SkillChip
                    skill={message.skill}
                    hash={message.skillHash}
                    sent
                  />
                )}
                {showState && (
                  <Badge>
                    <span>{statusLabels[message.state]}</span>
                  </Badge>
                )}
              </Text>
            )}
            {message.costWarning && (
              <StatusMessage variant="notice">
                {message.costWarning}
              </StatusMessage>
            )}
            {activity && <SessionActivity {...activity} />}
            {message.browserUnavailable && (
              <StatusMessage variant="notice">
                Browser unavailable — continued without it
              </StatusMessage>
            )}
            {message.usageWarning && (
              <StatusMessage variant="notice" tone="warning">
                {message.usageWarning}
              </StatusMessage>
            )}
            {message.author === 'operator' && !!stripAttachments.length && (
              <MessageAttachments attachments={stripAttachments} />
            )}
            {!suppressBody &&
              (message.body ||
                (message.author === 'operator' &&
                  stripAttachments.length > 0)) &&
              (message.author === 'operator' ? (
                <MessageBubble clamp={isLongPrompt(message.body)}>
                  <MessageBody
                    body={displayBody ?? message.body}
                    attachments={message.attachments}
                    renderAttachment={renderInlineAttachment}
                  />
                </MessageBubble>
              ) : (
                <Text as="div" size="ui" relaxed className="w-full">
                  <MessageBody
                    body={displayBody ?? message.body}
                    streaming={live}
                  />
                </Text>
              ))}
            {message.author === 'operator' &&
              !!message.codeComments?.length && (
                <CodeCommentCards comments={message.codeComments} />
              )}
            {!suppressBody &&
              message.author === 'agent' &&
              !live &&
              message.body && (
                <MessageActions>
                  <CopyButton
                    text={displayBody ?? message.body}
                    label="Copy message"
                  />
                </MessageActions>
              )}
            {showInterruption &&
              message.failureCause &&
              message.failureCause.kind !== 'interrupted' && (
                <StatusMessage
                  tone="warning"
                  data-failure-cause={message.failureCause.kind}
                >
                  {failureTitle(message.failureCause)}
                </StatusMessage>
              )}
            {message.interruption &&
              showInterruption &&
              (!message.failureCause ||
                message.failureCause.kind === 'interrupted') && (
                <StatusMessage tone="warning">
                  {interruptionLabels[message.interruption.reason]}
                </StatusMessage>
              )}
          </>
        ) : (
          <div aria-hidden="true" className="h-32" />
        )}
      </MessageFrame>
    </>
  );
}, sameArticle);
