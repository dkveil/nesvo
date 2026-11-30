import { useState } from 'react';
import type { DecideReviewInput, Review } from '@/entities/review';
import { Button } from '@/shared/ui/button';
import {
  CorrectionForm,
  DecisionActions,
} from '@/entities/review/decision-actions';
import { StatusMessage } from '@/shared/ui/status-message';
import { entityKey } from '@/shared/lib/host-key';

export type ReviewDecisionProps = {
  blockedReason: string;
  getBlockedReason?: (review: Review) => string;
  pending: Record<string, boolean>;
  decisionErrors: Record<string, string>;
  feedbacks: Record<string, string>;
  onFeedback: (reviewId: string, value: string) => void;
  onDecision: (
    review: Review,
    decision: DecideReviewInput['decision'],
    feedback: string,
  ) => void;
};

type Props = ReviewDecisionProps & {
  review: Review;
  compact?: boolean;
  size?: 'xs';
};

export function ReviewDecision({
  review,
  compact = false,
  size,
  blockedReason,
  getBlockedReason,
  pending,
  decisionErrors,
  feedbacks,
  onFeedback,
  onDecision,
}: Props) {
  const key = entityKey(review);
  const feedback = feedbacks[key] ?? '';
  const [expanded, setExpanded] = useState(!!feedback);
  const deciding = !!pending[key];
  const reason =
    review.status !== 'pending'
      ? 'This version is no longer awaiting a decision.'
      : getBlockedReason?.(review) || blockedReason;
  const disabled = !!reason || deciding;
  const unavailable = review.diff.status === 'unavailable';
  const formId = `review-correction-${key}`;
  const status = (deciding ||
    (reason && review.status === 'pending') ||
    (!reason && unavailable) ||
    decisionErrors[key]) && (
    <>
      {deciding && (
        <StatusMessage tone="loading">Saving decision…</StatusMessage>
      )}
      {reason && review.status === 'pending' && (
        <StatusMessage>{reason}</StatusMessage>
      )}
      {!reason && unavailable && (
        <StatusMessage tone="warning">
          Diff unavailable. Request changes before accepting.
        </StatusMessage>
      )}
      {decisionErrors[key] && (
        <StatusMessage tone="error" className="whitespace-pre-wrap">
          {decisionErrors[key]}
        </StatusMessage>
      )}
    </>
  );
  return (
    <DecisionActions
      inline={compact}
      status={status}
      form={
        expanded && (
          <CorrectionForm
            id={formId}
            value={feedback}
            onChange={value => onFeedback(key, value)}
            onSubmit={text => onDecision(review, 'request-changes', text)}
            help="Starts a correction in this session."
            disabled={disabled}
          />
        )
      }
    >
      <Button
        type="button"
        size={size}
        variant={compact ? 'secondary' : 'default'}
        disabled={disabled || unavailable}
        onClick={() => onDecision(review, 'accept', '')}
      >
        Accept result
      </Button>
      <Button
        type="button"
        size={size}
        variant="ghost"
        disabled={disabled}
        aria-expanded={expanded}
        aria-controls={formId}
        onClick={() => setExpanded(value => !value)}
      >
        Request changes
      </Button>
    </DecisionActions>
  );
}
