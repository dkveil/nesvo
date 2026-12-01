import { IconTile } from '@/shared/ui/icon-tile';
import type { ReactNode } from 'react';
import type { PullRequestReference } from '@nesvo/contracts';
import { GitPullRequest } from 'lucide-react';
import {
  ChecksIcon,
  checksLabels,
  PullRequestStateIcon,
  reviewDecisionLabels,
  usePullRequestDetails,
  visualState,
  visualStateLabels,
  type PullRequestApi,
} from '@/entities/pull-request';
import { DiffStat } from '@/entities/file-change';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { Separator } from '@/shared/ui/separator';
import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';

type PullRequestCardProps = {
  hostId: string;
  reference: PullRequestReference;
  api: PullRequestApi | null;
  unavailableReason: string;
  actions?: ReactNode;
  onReview: (reference: PullRequestReference) => void;
  onOpen: (reference: PullRequestReference) => void;
};

function MetaDivider() {
  return <span aria-hidden="true">·</span>;
}

export function PullRequestCard({
  hostId,
  reference,
  api,
  unavailableReason,
  actions,
  onReview,
  onOpen,
}: PullRequestCardProps) {
  const details = usePullRequestDetails({
    hostId,
    reference,
    api,
    enabled: !unavailableReason,
  });
  const label = `${reference.repository} #${reference.number}`;
  const data = details.data;
  if (!data && details.status === 'loading')
    return (
      <>
        <Separator />
        <div
          role="status"
          aria-label={`Loading pull request ${label}`}
          aria-busy="true"
          className="flex min-w-0 items-center gap-2.5 px-2.5 py-2"
        >
          <Skeleton shape="block" className="size-7" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="w-1/2" />
            <Skeleton className="w-1/3" />
          </div>
        </div>
      </>
    );
  if (!data)
    return (
      <HelperText
        breakAnywhere
        data-pull-request-card-fallback={`${reference.repository}#${reference.number}`}
      >
        Pull request {label}
        {details.error ? ' · Details are unavailable.' : ''}
      </HelperText>
    );
  const state = visualState(data);
  const review = reviewDecisionLabels[data.reviewDecision];
  return (
    <>
      <Separator />
      <section
        aria-label={`Pull request ${label}: ${data.title}`}
        data-pull-request-card={`${reference.repository}#${reference.number}`}
        className="flex min-w-0 items-center gap-2.5 px-2.5 py-2"
      >
        <IconTile>
          <PullRequestStateIcon state={state} />
        </IconTile>
        <div className="min-w-0 flex-1 space-y-0.5">
          <Text as="p" size="xs" className="flex min-w-0 items-center gap-1.5">
            <Text tone="muted" tabular className="shrink-0">
              #{data.number}
            </Text>
            <Text
              weight="medium"
              className="min-w-0 truncate"
              title={data.title}
            >
              {data.title}
            </Text>
          </Text>
          <HelperText className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span>{visualStateLabels[state]}</span>
            <MetaDivider />
            <Text tabular className="flex items-center gap-1.5">
              {data.changedFiles} {data.changedFiles === 1 ? 'file' : 'files'}
              <DiffStat additions={data.additions} deletions={data.deletions} />
            </Text>
            {data.checks !== 'none' && (
              <>
                <MetaDivider />
                <span className="flex items-center gap-1">
                  <ChecksIcon checks={data.checks} className="size-3" />
                  {checksLabels[data.checks]}
                </span>
              </>
            )}
            {review && (
              <>
                <MetaDivider />
                <span>{review}</span>
              </>
            )}
          </HelperText>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {actions}
          <Button
            type="button"
            size="xs"
            variant="outline"
            aria-label={`Review pull request #${data.number}`}
            onClick={() => onReview(reference)}
          >
            <GitPullRequest />
            Review
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            aria-label={`Open pull request #${data.number}`}
            onClick={() => onOpen(reference)}
          >
            Open
          </Button>
        </div>
      </section>
    </>
  );
}
