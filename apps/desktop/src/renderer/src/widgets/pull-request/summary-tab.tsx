import { Text } from '@/shared/ui/text';
import { List, ListItem } from '@/shared/ui/list';
import { ListGroup } from '@/shared/ui/list-group';
import { HelperText } from '@/shared/ui/helper-text';
import type { ReactNode } from 'react';
import type { PullRequest, PullRequestCheck } from '@nesvo/contracts';
import { ExternalLink } from 'lucide-react';
import { StatusIcon, type StatusKind } from '@/entities/status';
import { MessageBody } from '@/widgets/conversation/message-body';
import { Badge } from '@/shared/ui/badge';
import { IconButton } from '@/shared/ui/icon-button';
import { ListRow } from '@/shared/ui/list-row';
import { SectionLabel } from '@/shared/ui/section-label';
import { openExternal } from './open-external';
import type { ReviewDraft, ReviewEvent } from './review-event';
import { ReviewForm } from './review-form';
import type { ActionState } from './use-pull-request-actions';

const REVIEW_DECISION_LABELS: Record<PullRequest['reviewDecision'], string> = {
  approved: 'Approved',
  'changes-requested': 'Changes requested',
  'review-required': 'Review required',
  none: '',
};

type SummaryTabProps = {
  pullRequest: PullRequest;
  blockedReason: string;
  reviewEvents: ReviewEvent[];
  reviewDraft: ReviewDraft;
  reviewState: ActionState | undefined;
  onReviewDraftChange: (draft: ReviewDraft) => void;
  onReview: () => void;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <SectionLabel>{title}</SectionLabel>
      {children}
    </section>
  );
}

const checkStatus = (check: PullRequestCheck): StatusKind => {
  if (check.status !== 'completed') return 'pending';
  if (check.conclusion === 'success') return 'success';
  if (
    check.conclusion === 'failure' ||
    check.conclusion === 'timed-out' ||
    check.conclusion === 'action-required' ||
    check.conclusion === 'cancelled'
  )
    return 'error';
  return 'idle';
};

const checkLabel = (check: PullRequestCheck) =>
  check.status === 'completed'
    ? (check.conclusion ?? 'completed').replace('-', ' ')
    : check.status.replace('-', ' ');

export function SummaryTab({
  pullRequest,
  blockedReason,
  reviewEvents,
  reviewDraft,
  reviewState,
  onReviewDraftChange,
  onReview,
}: SummaryTabProps) {
  const decision = REVIEW_DECISION_LABELS[pullRequest.reviewDecision];
  return (
    <div className="space-y-5 p-4">
      <div className="grid grid-cols-2 gap-4">
        <Section title="Reviewers">
          {decision && (
            <div>
              <Badge
                tone={
                  pullRequest.reviewDecision === 'approved'
                    ? 'success'
                    : pullRequest.reviewDecision === 'changes-requested'
                      ? 'error'
                      : 'neutral'
                }
              >
                {decision}
              </Badge>
            </div>
          )}
          {pullRequest.reviewers.length > 0 ? (
            <List className="flex flex-wrap gap-1">
              {pullRequest.reviewers.map(reviewer => (
                <ListItem key={reviewer.login}>
                  <Badge>{reviewer.login}</Badge>
                </ListItem>
              ))}
            </List>
          ) : (
            <HelperText>No reviewers</HelperText>
          )}
        </Section>
        <Section title="Labels">
          {pullRequest.labels.length > 0 ? (
            <List className="flex flex-wrap gap-1">
              {pullRequest.labels.map(label => (
                <ListItem key={label}>
                  <Badge appearance="outline">{label}</Badge>
                </ListItem>
              ))}
            </List>
          ) : (
            <HelperText>No labels</HelperText>
          )}
        </Section>
      </div>
      {pullRequest.checkRuns.length > 0 && (
        <Section title={`Checks · ${pullRequest.checkRuns.length}`}>
          <ListGroup className="-mx-2">
            {pullRequest.checkRuns.map((check, index) => (
              <ListItem key={`${check.name}:${index}`}>
                <ListRow
                  leading={
                    <StatusIcon
                      status={checkStatus(check)}
                      className="size-3.5"
                    />
                  }
                  title={check.name}
                  trailing={
                    <>
                      {check.url && (
                        <IconButton
                          label={`Open check ${check.name}`}
                          size={20}
                          onClick={() => check.url && openExternal(check.url)}
                        >
                          <ExternalLink />
                        </IconButton>
                      )}
                      <Text size="xs">{checkLabel(check)}</Text>
                    </>
                  }
                />
              </ListItem>
            ))}
          </ListGroup>
        </Section>
      )}
      <Section title="Description">
        {pullRequest.body.trim() ? (
          <Text as="div" size="ui" relaxed>
            <MessageBody
              body={pullRequest.body}
              githubPullRequestUrl={pullRequest.url}
            />
          </Text>
        ) : (
          <HelperText>No description.</HelperText>
        )}
      </Section>
      {pullRequest.state === 'open' && (
        <Section title="Your review">
          <ReviewForm
            events={reviewEvents}
            draft={reviewDraft}
            blockedReason={blockedReason}
            state={reviewState}
            onChange={onReviewDraftChange}
            onSubmit={onReview}
          />
        </Section>
      )}
    </div>
  );
}
