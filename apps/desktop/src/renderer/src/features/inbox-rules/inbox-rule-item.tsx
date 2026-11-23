import { useState } from 'react';
import {
  ALLOW_WORKFLOW_LAUNCH_ALWAYS,
  inboxRuleLimits,
  type PullRequestReference,
} from '@nesvo/contracts';
import ReactMarkdown from 'react-markdown';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { NativeDisclosure } from '@/shared/ui/disclosure';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { cn } from '@/shared/lib/cn';
import { StatusMessage } from '@/shared/ui/status-message';
import type { HostedInboxItem, InboxItemDecision } from './use-inbox-items';

type SummaryProps = {
  item: HostedInboxItem;
  onOpenChanges?: () => void;
  onOpenPullRequest?: (reference: PullRequestReference) => void;
};

export function InboxRuleSummary({
  item,
  onOpenChanges,
  onOpenPullRequest,
}: SummaryProps) {
  const { presentation } = item;
  const diff = presentation.diff;
  if (item.binding === 'external')
    return (
      <div className="min-w-0 space-y-2">
        <Badge appearance="outline" className="max-w-full">
          <span className="truncate">{item.source}</span>
        </Badge>
        <div className="max-h-48 space-y-1.5 overflow-y-auto text-ui [overflow-wrap:anywhere] [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_pre]:whitespace-pre-wrap">
          <ReactMarkdown
            skipHtml
            allowedElements={[
              'p',
              'strong',
              'em',
              'ol',
              'ul',
              'li',
              'pre',
              'code',
              'blockquote',
              'br',
            ]}
            unwrapDisallowed
          >
            {presentation.text}
          </ReactMarkdown>
        </div>
        {item.note && (
          <p className="text-2xs text-muted-foreground">{item.note}</p>
        )}
      </div>
    );
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-ui [overflow-wrap:anywhere] whitespace-pre-wrap">
        {presentation.text || item.subject}
      </p>
      {presentation.command && (
        <CodeBlock
          code={presentation.command}
          variant="flat"
          aria-label="Command"
          className="pr-9"
          wrap
          maxHeightClassName="max-h-32"
        />
      )}
      {presentation.show.includes('diff') && (
        <div className="flex flex-wrap items-center gap-2 text-2xs text-muted-foreground">
          <span>
            {diff
              ? diff.error
                ? diff.error
                : `${diff.files.length}${diff.truncated ? '+' : ''} changed ${diff.files.length === 1 ? 'file' : 'files'} (${diff.scope === 'branch' ? 'branch' : 'uncommitted'})`
              : 'Reading the diff…'}
          </span>
          {onOpenChanges && (
            <Button variant="link" size="inline" onClick={onOpenChanges}>
              Open changes
            </Button>
          )}
        </div>
      )}
      {diff && diff.files.length > 0 && (
        <NativeDisclosure
          title={
            <span className="text-2xs text-muted-foreground">
              Changed files
            </span>
          }
          triggerLabel="Show the changed files"
          className="-ml-2"
        >
          <ul className="max-h-40 space-y-0.5 overflow-y-auto text-2xs [overflow-wrap:anywhere]">
            {diff.files.map(file => (
              <li key={file.path}>
                {file.path}
                {file.additions !== null && (
                  <span className="text-muted-foreground">
                    {' '}
                    +{file.additions} −{file.deletions ?? 0}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </NativeDisclosure>
      )}
      {presentation.pullRequest && onOpenPullRequest && (
        <Button
          variant="link"
          size="inline"
          onClick={() => onOpenPullRequest(presentation.pullRequest!)}
        >
          Review pull request #{presentation.pullRequest.number}
        </Button>
      )}
      {presentation.plan && (
        <NativeDisclosure
          title={<span className="text-2xs text-muted-foreground">Plan</span>}
          triggerLabel="Show the plan"
          className="-ml-2"
        >
          <p className="max-h-60 overflow-y-auto text-ui whitespace-pre-wrap [overflow-wrap:anywhere]">
            {presentation.plan}
          </p>
        </NativeDisclosure>
      )}
      {presentation.report && (
        <p className="text-2xs text-muted-foreground [overflow-wrap:anywhere]">
          Report {presentation.report.status} · {presentation.report.summary}
        </p>
      )}
      {item.outcome && (
        <p className="text-2xs text-muted-foreground [overflow-wrap:anywhere]">
          {item.outcome}
        </p>
      )}
    </div>
  );
}

type DecisionsProps = {
  item: HostedInboxItem;
  enabled: boolean;
  deciding: boolean;
  error?: string;
  compact?: boolean;
  via?: InboxItemDecision['via'];
  onDecide: (decision: InboxItemDecision) => void;
};

export function InboxRuleDecisions({
  item,
  enabled,
  deciding,
  error,
  compact = false,
  via = 'desktop',
  onDecide,
}: DecisionsProps) {
  const [note, setNote] = useState('');
  if (item.status !== 'pending') return null;
  const external = item.binding === 'external';
  const launch =
    item.binding === 'workflow-launch' &&
    item.options.includes(ALLOW_WORKFLOW_LAUNCH_ALWAYS);
  const disabled = !enabled || deciding;
  const withNote = note.trim() ? { note: note.trim() } : {};
  const commentField = external && (
    <Textarea
      aria-label="Operator comment"
      placeholder="Optional comment"
      resize="none"
      rows={2}
      className="min-h-0 w-full"
      maxLength={inboxRuleLimits.note}
      value={note}
      disabled={disabled}
      onChange={event => setNote(event.target.value)}
    />
  );
  return (
    <div
      className={cn(
        compact
          ? 'contents'
          : 'flex min-w-0 flex-col items-end gap-1.5 justify-self-end self-center',
        !compact && (external ? 'w-full max-w-[22rem]' : 'max-w-56'),
      )}
    >
      <div
        data-inbox-actions={compact ? '' : undefined}
        className={cn(
          'flex items-center justify-end gap-2',
          (item.action !== 'hold' || !compact || launch) && 'flex-wrap',
        )}
      >
        {item.action === 'hold' && (
          <Input
            aria-label={`Note for ${item.rule?.name}`}
            placeholder="Optional note"
            className="w-32 shrink-0"
            maxLength={inboxRuleLimits.note}
            value={note}
            disabled={disabled}
            onChange={event => setNote(event.target.value)}
          />
        )}
        {!compact && commentField}
        {item.action === 'hold' && (
          <>
            <Button
              variant="secondary"
              disabled={disabled}
              onClick={() =>
                onDecide({ decision: 'approve', via, ...withNote })
              }
            >
              {launch ? 'Allow once' : 'Approve'}
            </Button>
            {launch && (
              <Button
                variant="outline"
                disabled={disabled}
                onClick={() =>
                  onDecide({
                    decision: 'approve',
                    option: ALLOW_WORKFLOW_LAUNCH_ALWAYS,
                    via,
                    ...withNote,
                  })
                }
              >
                Always allow
              </Button>
            )}
            <Button
              variant="ghost"
              disabled={disabled}
              onClick={() =>
                onDecide({ decision: 'decline', via, ...withNote })
              }
            >
              Decline
            </Button>
          </>
        )}
        {item.action === 'ask' &&
          item.options.map(option => (
            <Button
              key={option}
              variant="secondary"
              className="h-auto min-h-7 max-w-full py-1 whitespace-normal [overflow-wrap:anywhere]"
              disabled={disabled}
              onClick={() =>
                onDecide({
                  decision: 'answer',
                  option,
                  via,
                  ...(external ? withNote : {}),
                })
              }
            >
              {external && /^(approve|reject)$/u.test(option)
                ? option[0]!.toUpperCase() + option.slice(1)
                : option}
            </Button>
          ))}
        {item.action !== 'hold' && !external && (
          <Button
            variant="ghost"
            disabled={disabled}
            onClick={() => onDecide({ decision: 'dismiss', via })}
          >
            Dismiss
          </Button>
        )}
      </div>
      {compact && external && (
        <div className="col-start-2 row-start-2 w-[min(34vw,22rem)]">
          {commentField}
        </div>
      )}
      {deciding && (
        <StatusMessage
          tone="loading"
          className={compact ? 'col-span-full' : undefined}
        >
          Sending decision…
        </StatusMessage>
      )}
      {error && (
        <StatusMessage
          tone="error"
          className={compact ? 'col-span-full' : undefined}
        >
          {error}
        </StatusMessage>
      )}
    </div>
  );
}
