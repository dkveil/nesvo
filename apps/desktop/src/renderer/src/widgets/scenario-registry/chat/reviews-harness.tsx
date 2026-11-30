import { useRef, useState } from 'react';
import type { Review } from '@/entities/review';
import { SessionReviews } from '@/widgets/session-reviews';
import type { ScenarioContext } from '../scenario';
import { buildReview } from '../fixtures/reviews';
import { completedConversation, chatFactory } from './chat-sessions';
import { scenarioReviewDecisions } from './decision-actions';

type ReviewsVariant = 'pending' | 'versions' | 'diff-states';

type ReviewsHarnessProps = {
  context: ScenarioContext;
  variant: ReviewsVariant;
};

const noop = () => undefined;

const buildReviews = (
  context: ScenarioContext,
  variant: ReviewsVariant,
): Review[] => {
  const factory = chatFactory(context, 690);
  const session = completedConversation(factory);
  const review = (overrides: Partial<Review>) =>
    buildReview(factory, session, overrides);
  if (variant === 'pending') return [review({ status: 'pending' })];
  if (variant === 'diff-states')
    return [
      review({
        version: 3,
        status: 'pending',
        diff: {
          status: 'unavailable',
          detail: 'The worktree was removed before the diff was saved.',
          patch: '',
          files: [],
          fingerprint: null,
        },
      }),
      review({
        version: 2,
        status: 'superseded',
        diff: {
          status: 'not-applicable',
          detail: 'This turn changed no files.',
          patch: '',
          files: [],
          fingerprint: null,
        },
      }),
      review({ version: 1, status: 'superseded' }),
    ];
  return [
    review({ version: 4, status: 'pending' }),
    review({
      version: 3,
      status: 'changes-requested',
      decision: {
        id: factory.id(),
        decision: 'request-changes',
        feedback: 'Keep the typed password after a failed attempt.',
        at: factory.clock.minutesAgo(20),
      },
    }),
    review({
      version: 2,
      status: 'rejected',
      decision: {
        id: factory.id(),
        decision: 'reject',
        feedback: 'Wrong approach.',
        at: factory.clock.minutesAgo(40),
      },
    }),
    review({ version: 1, status: 'superseded' }),
  ];
};

export const ReviewsHarness = ({ context, variant }: ReviewsHarnessProps) => {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(true);
  const [reviews] = useState(() => buildReviews(context, variant));
  return (
    <div className="flex justify-end p-3">
      <SessionReviews
        open={open}
        onOpenChange={setOpen}
        triggerRef={trigger}
        triggerSize={32}
        reviews={reviews}
        allReviews={reviews}
        focusedId={reviews[0]?.id ?? ''}
        onSession={noop}
        onOpenDiff={noop}
        {...scenarioReviewDecisions()}
      />
    </div>
  );
};
