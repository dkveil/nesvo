import { useState } from 'react';
import {
  codeReviewLimits,
  type DesktopApi,
  type TrackedPullRequestList,
} from '@nesvo/contracts';
import type { PullRequestTarget } from '@/entities/pull-request';
import { PullRequestsPane } from '@/pages/workspace/pull-requests/pull-requests-pane';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import { PullRequestsView } from '@/widgets/pull-requests';
import { localComputer, sshComputer } from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { FIXTURE_REPOSITORY } from '../fixtures/pull-requests';
import { createSessionFactory, PROJECT_DIRECTORY } from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import type { ScenarioContext } from '../scenario';
import {
  details,
  reviewSettings,
  secondRepository,
  summary,
  tracked,
} from './fixtures';
import { reviewDraft } from './review-fixtures';
import { PanelHarness } from './panel-harness';
import { fail, nothing, pending } from './play';
export type ListMode =
  | 'default'
  | 'all'
  | 'refresh'
  | 'empty'
  | 'pending-repos'
  | 'pending-list'
  | 'no-repos'
  | 'unsupported-tracking'
  | 'non-github'
  | 'error'
  | 'all-error'
  | 'partial'
  | 'truncated'
  | 'truncated-single'
  | 'offline'
  | 'multi-host'
  | 'batch-pending'
  | 'batch-error'
  | 'review-pending'
  | 'bulk';

const rows = (clock: ScenarioContext['clock'], count: number) =>
  Array.from({ length: count }, (_, index) =>
    summary(clock, 42 + index, {
      title:
        [
          'Validate the login form on blur',
          'Restore the account settings shortcut',
          'Document retry behavior',
        ][index] ?? `Add form regression case ${index + 1}`,
      checks: index === 1 ? 'pending' : 'passing',
      updatedAt: clock.hoursAgo(index + 1),
    }),
  );

const listApi = (
  context: ScenarioContext,
  mode: ListMode,
): Partial<DesktopApi> => {
  const { clock } = context;
  const repositories = tracked(clock);
  const items = rows(
    clock,
    mode === 'bulk' ? codeReviewLimits.bulkReviews + 1 : 3,
  );
  let reads = 0;
  return {
    listTrackedRepositories: async () => {
      if (mode === 'pending-repos') return pending();
      if (['no-repos', 'unsupported-tracking', 'non-github'].includes(mode))
        return [];
      return ['all', 'all-error', 'partial', 'truncated'].includes(mode)
        ? repositories
        : repositories.slice(0, 1);
    },
    listPullRequests: async ({ query, scope }) => {
      reads++;
      if (mode === 'pending-list' || (mode === 'refresh' && reads > 1))
        return pending();
      if (mode === 'non-github')
        return fail('Could not determine the base repo: no Git remotes.');
      if (mode === 'error')
        return fail('GitHub CLI authentication expired for this account.');
      return {
        repository: FIXTURE_REPOSITORY,
        truncated: mode === 'truncated-single',
        items: query || scope !== 'open' || mode === 'empty' ? [] : items,
      };
    },
    listTrackedPullRequests: async ({ scope, query }) => {
      if (mode === 'all-error')
        return fail('The computer stopped responding to the list request.');
      return repositories.map((repo, index): TrackedPullRequestList => {
        if (mode === 'partial' && index === 1)
          return {
            repository: repo.repository,
            trackedId: repo.id,
            status: 'error',
            code: 'unavailable',
            message: 'GitHub CLI could not reach this repository.',
          };
        return {
          status: 'ready',
          trackedId: repo.id,
          repository: repo.repository,
          truncated: mode === 'truncated' && index === 0,
          items:
            scope !== 'open' || query
              ? []
              : index === 0
                ? items
                : [
                    summary(clock, 18, {
                      repository: secondRepository,
                      url: `https://github.com/${secondRepository}/pull/18`,
                      title: 'Validate the token refresh response',
                      updatedAt: clock.minutesAgo(27),
                    }),
                  ],
        };
      });
    },
    readPullRequest: async ({ number, repository }) => {
      if (mode === 'batch-pending') return pending();
      if (mode === 'batch-error')
        return fail('GitHub could not find this pull request.');
      return details(
        clock,
        { repository, url: `https://github.com/${repository}/pull/${number}` },
        number,
      );
    },
    readCodeReviewSettings: async () => reviewSettings(clock),
    startPullRequestReview: async ({ reference }) => {
      if (mode === 'review-pending') return pending();
      return reviewDraft(clock, { reference, status: 'queued' });
    },
  };
};

export const ListHarness = ({
  context,
  mode,
  story,
  pane = false,
  openPanel = false,
}: {
  context: ScenarioContext;
  mode: ListMode;
  story: string;
  pane?: boolean;
  openPanel?: boolean;
}) => {
  const [target, setTarget] = useState<PullRequestTarget | null>(null);
  const [api] = useState(() => stubApi(listApi(context, mode)));
  const hostId = fixtureId(8809, Number.parseInt(story, 36));
  const [computers] = useState(() => {
    const computer = localComputer({
      status: mode === 'offline' ? 'disconnected' : 'connected',
    });
    const first = {
      ...computer,
      id: pane ? 'local' : hostId,
      capabilities:
        mode === 'unsupported-tracking'
          ? computer.capabilities.filter(
              value => value !== 'tracked-repositories',
            )
          : computer.capabilities,
    };
    return mode === 'multi-host' ? [first, sshComputer()] : [first];
  });
  const directory = ['no-repos', 'unsupported-tracking'].includes(mode)
    ? ''
    : PROJECT_DIRECTORY;
  const apiFor = () => api;
  if (pane)
    return (
      <PullRequestsPane
        pullRequestHandoff={null}
        store={{ computers } as WorkspaceStore}
        selected={createSessionFactory(context.clock, 8802).session()}
        pullRequestApi={apiFor}
        panel={null}
        pullRequestTarget={null}
        openPullRequest={setTarget}
        setSettingsPage={nothing}
      />
    );
  return (
    <div className="flex min-h-0 flex-1" data-gallery-host={hostId}>
      <PullRequestsView
        computers={computers}
        hostId={hostId}
        directory={directory}
        apiFor={apiFor}
        openTarget={target}
        onOpen={setTarget}
      />
      {openPanel && target && (
        <PanelHarness context={context} target={target} />
      )}
    </div>
  );
};
