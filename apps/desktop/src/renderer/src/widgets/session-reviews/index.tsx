import { SectionLabel } from '@/shared/ui/section-label';
import { useEffect, useRef, useState, type Ref } from 'react';
import { ArrowUpRight, ClipboardCheck } from 'lucide-react';
import {
  fileKindLabels,
  reviewDate,
  reviewPreview,
  reviewStatusLabels,
  type Review,
} from '@/entities/review';
import { modelLabel } from '@/entities/session';
import { isDelegationReply } from '@/entities/session/delegation-reply';
import {
  ReviewDecision,
  type ReviewDecisionProps,
} from '@/features/review-decision';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { IconButton } from '@/shared/ui/icon-button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { StatusDot } from '@/shared/ui/status-dot';
import { ListRow } from '@/shared/ui/list-row';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';
import { List, ListItem } from '@/shared/ui/list';
import { Separator } from '@/shared/ui/separator';

type Props = ReviewDecisionProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerRef: Ref<HTMLButtonElement>;
  triggerSize: 24 | 32;
  reviews: Review[];
  allReviews: Review[];
  focusedId: string;
  onSession: (sessionId: string, targetId?: string) => void;
  onOpenDiff: (reviewId: string, path?: string) => void;
};

type VersionProps = ReviewDecisionProps & {
  review: Review;
  allReviews: Review[];
  focused: boolean;
  latest: boolean;
  onSession: (sessionId: string, targetId?: string) => void;
  onOpenDiff: (reviewId: string, path?: string) => void;
};

function useOpenWhenFocused(focused: boolean) {
  const [open, setOpen] = useState(focused);
  const [wasFocused, setWasFocused] = useState(focused);
  if (focused !== wasFocused) {
    setWasFocused(focused);
    if (focused) setOpen(true);
  }
  return [open, setOpen] as const;
}

function ReviewVersion({
  review,
  allReviews,
  focused,
  latest,
  onSession,
  onOpenDiff,
  ...decisionProps
}: VersionProps) {
  const [open, setOpen] = useOpenWhenFocused(focused);
  const status =
    review.status === 'superseded' && review.decision?.decision === 'accept'
      ? 'Accepted'
      : review.status === 'changes-requested' ||
          (review.status === 'superseded' &&
            review.decision?.decision === 'request-changes')
        ? 'Corrections'
        : review.status === 'superseded' &&
            review.decision?.decision === 'reject'
          ? 'Rejected'
          : reviewStatusLabels[review.status];
  const statusBadge = (
    <Badge
      appearance="outline"
      tone={
        status === 'Accepted'
          ? 'success'
          : status === 'Corrections' || status === 'Pending'
            ? 'warning'
            : 'neutral'
      }
    >
      {status}
    </Badge>
  );
  const decision = (review.status === 'pending' ||
    decisionProps.feedbacks[entityKey(review)] ||
    decisionProps.decisionErrors[entityKey(review)]) && (
    <ReviewDecision review={review} {...decisionProps} size="xs" />
  );
  const details = (
    <div className="space-y-3">
      <header className="space-y-1">
        <SectionLabel as="h3" emphasis>
          {review.title}
        </SectionLabel>
        <HelperText breakAnywhere>
          {review.role === 'worker'
            ? 'Worker · '
            : review.dependencies.length > 0
              ? 'Orchestrator · '
              : ''}{' '}
          {review.provider} · {modelLabel(review.model)} ·{' '}
          {reviewDate(review.createdAt)}
        </HelperText>
      </header>
      <section className="space-y-2">
        <SectionLabel as="h4" emphasis>
          Task
        </SectionLabel>
        <Text
          as="p"
          size="xs"
          tone="default"
          relaxed
          breakAnywhere
          className="whitespace-pre-wrap"
        >
          {review.task}
        </Text>
        {review.scope && (
          <HelperText breakAnywhere>Scope: {review.scope}</HelperText>
        )}
      </section>
      {!isDelegationReply(review.summary) && (
        <section aria-label="Result summary" className="space-y-2">
          <SectionLabel as="h4" emphasis>
            Summary
          </SectionLabel>
          <Text
            as="p"
            size="xs"
            tone="default"
            relaxed
            breakAnywhere
            className="whitespace-pre-wrap"
          >
            {review.summary || 'No summary.'}
          </Text>
        </section>
      )}
      <section aria-label="File changes" className="space-y-2">
        <SectionLabel as="h4" emphasis>
          File changes
        </SectionLabel>
        {review.diff.status !== 'not-applicable' && (
          <HelperText>
            Changes between the start and end of this turn. Concurrent edits
            outside the session may also appear.
          </HelperText>
        )}
        {review.diff.status === 'not-applicable' ? (
          <HelperText>
            {review.diff.detail ??
              'This read-only result has no file changes. You can accept the summary.'}
          </HelperText>
        ) : review.diff.status === 'unavailable' ? (
          <HelperText>
            {review.diff.detail ??
              'A complete diff is unavailable. Request changes before accepting this result.'}
          </HelperText>
        ) : (
          <>
            {review.diff.detail && (
              <HelperText>{review.diff.detail}</HelperText>
            )}
            {review.diff.files.length > 0 ? (
              <List className="max-h-48 overflow-y-auto">
                {review.diff.files.map(file => (
                  <ListItem key={file.path}>
                    <ListRow
                      title={file.path}
                      trailing={fileKindLabels[file.kind]}
                      onClick={() => onOpenDiff(review.id, file.path)}
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <HelperText>No file changes were recorded.</HelperText>
            )}
          </>
        )}
        {review.diff.patch && (
          <Button
            type="button"
            variant="outline"
            aria-label={`View diff for version ${review.version}`}
            onClick={() => onOpenDiff(review.id)}
          >
            View diff
            <ArrowUpRight />
          </Button>
        )}
      </section>
      {review.dependencies.length > 0 && (
        <section className="space-y-2">
          <SectionLabel as="h4" emphasis>
            Worker results
          </SectionLabel>
          <div className="flex flex-wrap gap-2">
            {review.dependencies.map(dependency => {
              const source = allReviews.find(
                item =>
                  item.id === dependency.reviewId &&
                  item.hostId === review.hostId,
              );
              return (
                <Button
                  key={dependency.reviewId}
                  type="button"
                  variant="outline"
                  className="max-w-full"
                  onClick={() =>
                    onSession(
                      hostKey(dependency.sessionId, review.hostId),
                      `review-${dependency.reviewId}`,
                    )
                  }
                >
                  <span className="truncate">
                    {source?.title ?? 'Worker result'} · version{' '}
                    {dependency.version}
                  </span>
                  <ArrowUpRight />
                </Button>
              );
            })}
          </div>
        </section>
      )}
      {review.decision && (
        <section aria-label="Saved decision" className="space-y-2">
          <Separator className="mb-4" />
          <SectionLabel as="h4" emphasis>
            Your decision
          </SectionLabel>
          <Text as="p" size="xs" tone="default">
            {review.decision.decision === 'accept'
              ? 'This version was accepted.'
              : review.decision.decision === 'reject'
                ? 'This version was rejected.'
                : 'Changes were requested for this version.'}
          </Text>
          <Text as="p" size="xs" tone="muted">
            {reviewDate(review.decision.at)}
          </Text>
          {review.decision.feedback && (
            <Text
              as="p"
              size="xs"
              tone="default"
              relaxed
              breakAnywhere
              className="whitespace-pre-wrap"
            >
              {review.decision.feedback}
            </Text>
          )}
        </section>
      )}
    </div>
  );
  return (
    <section
      id={`review-${review.id}`}
      aria-label={`Session result: version ${review.version}`}
      className="space-y-2"
    >
      {latest && (
        <>
          <div className="flex items-center justify-between gap-2">
            <Text size="xs" weight="medium">
              Version {review.version}
            </Text>
            {statusBadge}
          </div>
          <HelperText breakAnywhere>{reviewPreview(review)}</HelperText>
          {decision}
        </>
      )}
      <Disclosure
        mode="native"
        lazyContent
        triggerLabel={`Open version ${review.version}`}
        title={latest ? 'Result details' : `Version ${review.version}`}
        meta={latest ? undefined : statusBadge}
        description={latest ? undefined : reviewPreview(review)}
        open={open}
        onOpenChange={setOpen}
        className="py-1"
        contentClassName="space-y-3 pt-2 pb-3"
      >
        {details}
        {!latest && decision}
      </Disclosure>
    </section>
  );
}

export function SessionReviews({
  open,
  onOpenChange,
  triggerRef,
  triggerSize,
  reviews,
  allReviews,
  focusedId,
  onSession,
  onOpenDiff,
  ...decisionProps
}: Props) {
  const versions = [...reviews].sort(
    (left, right) =>
      right.version - left.version ||
      right.createdAt.localeCompare(left.createdAt),
  );
  const [latest, ...earlier] = versions;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!open || !focusedId) return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById('review-' + focusedId)
        ?.scrollIntoView({ block: 'nearest' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [focusedId, open]);
  const focusedEarlier = earlier.some(review => review.id === focusedId);
  const [earlierOpen, setEarlierOpen] = useOpenWhenFocused(focusedEarlier);
  if (!latest) return null;
  const earlierLabel = `${earlier.length} earlier ${earlier.length === 1 ? 'version' : 'versions'}`;
  const renderVersion = (review: Review) => (
    <ReviewVersion
      key={review.id}
      review={review}
      allReviews={allReviews}
      focused={review.id === focusedId}
      latest={review.id === latest.id}
      onSession={onSession}
      onOpenDiff={onOpenDiff}
      {...decisionProps}
    />
  );
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <IconButton
          ref={triggerRef}
          size={triggerSize}
          label="Saved results"
          pressed={open}
          className="relative"
        >
          <ClipboardCheck />
          {latest.status === 'pending' && (
            <StatusDot tone="warning" className="absolute top-1 right-1" />
          )}
        </IconButton>
      </PopoverTrigger>
      <PopoverContent
        onOpenAutoFocus={event => {
          event.preventDefault();
          title.current?.focus();
        }}
        side="bottom"
        align="end"
        size="lg"
        surface="solid"
        scroll
        aria-label="Saved results"
        className="space-y-3"
      >
        <SectionLabel as="h2" emphasis ref={title} tabIndex={-1}>
          Saved results
        </SectionLabel>
        <Separator />
        {renderVersion(latest)}
        {earlier.length > 0 && <Separator />}
        {earlier.length > 0 && (
          <Disclosure
            mode="native"
            lazyContent
            triggerLabel={earlierLabel}
            title={earlierLabel}
            open={earlierOpen}
            onOpenChange={setEarlierOpen}
            contentClassName="space-y-2 pt-1"
          >
            {earlier.map(renderVersion)}
          </Disclosure>
        )}
      </PopoverContent>
    </Popover>
  );
}
