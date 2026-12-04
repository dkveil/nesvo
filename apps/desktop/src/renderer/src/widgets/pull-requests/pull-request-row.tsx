import { ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';
import { RelativeTime } from '@/shared/ui/relative-time';
import { CheckRow } from '@/shared/ui/check-row';
import type { PullRequestSummary } from '@nesvo/contracts';
import {
  ChecksIcon,
  PullRequestStateIcon,
  visualState,
  visualStateLabels,
} from '@/entities/pull-request';
import { DiffStat } from '@/entities/file-change';
import { ListRow } from '@/shared/ui/list-row';

type PullRequestRowProps = {
  pullRequest: PullRequestSummary;
  selected: boolean;
  now: number;
  showRepository?: boolean;
  onOpen: () => void;
  checked?: boolean;
};

export function PullRequestRow({
  pullRequest,
  selected,
  now,
  showRepository = false,
  onOpen,
  checked,
}: PullRequestRowProps) {
  const state = visualState(pullRequest);
  const label = `${visualStateLabels[state]} pull request #${pullRequest.number}: ${pullRequest.title}`;
  const content = {
    density: 'two-line' as const,
    title: (
      <>
        <Text weight="normal" tone="muted" tabular>
          #{pullRequest.number}
        </Text>{' '}
        {pullRequest.title}
      </>
    ),
    description: (
      <>
        {showRepository && (
          <span className="mr-2">{pullRequest.repository}</span>
        )}
        <span className="mr-2">{pullRequest.author?.login ?? 'unknown'}</span>
        <Text mono>
          {pullRequest.headRefName} → {pullRequest.baseRefName}
        </Text>
      </>
    ),
    trailing: (
      <span className="flex items-center gap-3">
        <span className="flex size-3.5 items-center justify-center">
          <ChecksIcon checks={pullRequest.checks} className="size-3.5" />
        </span>
        <DiffStat
          additions={pullRequest.additions}
          deletions={pullRequest.deletions}
          className="min-w-20 justify-end"
        />
        <RelativeTime
          at={pullRequest.updatedAt}
          now={now}
          className="w-8 text-right"
        />
      </span>
    ),
  };
  return (
    <ListItem>
      {checked === undefined ? (
        <ListRow
          {...content}
          selected={selected}
          onClick={onOpen}
          mainProps={{ 'aria-label': label }}
          leading={<PullRequestStateIcon state={state} />}
        />
      ) : (
        <CheckRow
          {...content}
          selected={checked}
          checked={checked}
          onCheckedChange={onOpen}
          checkboxProps={{ 'aria-label': label }}
        />
      )}
    </ListItem>
  );
}
