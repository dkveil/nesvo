import { useState, type ComponentProps, type ReactNode } from 'react';
import type { DesktopApi, PullRequest } from '@nesvo/contracts';
import type { PullRequestTarget } from '@/entities/pull-request';
import PullRequestPanel from '@/widgets/pull-request';
import { createSessionFactory, PROJECT_DIRECTORY } from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import type { ScenarioContext } from '../scenario';
import { details, reference, reviewSettings } from './fixtures';
import { nothing } from './play';

type PanelOptions = Partial<
  Pick<
    ComponentProps<typeof PullRequestPanel>,
    | 'layout'
    | 'blockedReason'
    | 'reviewBlockedReason'
    | 'sendTargetTitle'
    | 'agentComments'
  >
> & {
  pullRequest?: Partial<PullRequest>;
  linked?: 'idle' | 'busy';
  api?: Partial<DesktopApi>;
};

export const PanelHarness = ({
  context,
  target = { hostId: 'local', reference },
  options = {},
}: {
  context: ScenarioContext;
  target?: PullRequestTarget;
  options?: PanelOptions;
}) => {
  const { clock } = context;
  const [session, setSession] = useState(() =>
    options.linked
      ? createSessionFactory(clock, 8811).session({
          pullRequest: target.reference,
          status: options.linked === 'busy' ? 'running' : 'completed',
        })
      : null,
  );
  const [api] = useState(() =>
    stubApi({
      readPullRequest: async () =>
        details(clock, options.pullRequest, target.reference.number),
      readPullRequestFiles: async () => ({
        reference: target.reference,
        headSha: details(clock).headSha,
        files: [],
        truncated: false,
      }),
      readPullRequestThreads: async () => ({
        reference: target.reference,
        threads: [],
        truncated: false,
      }),
      readCodeReviewSettings: async () => reviewSettings(clock),
      listPullRequestReviews: async () => [],
      subscribe: () => nothing,
      actOnPullRequest: async ({ action, actionId }) => ({
        action: action.action,
        actionId,
        detail: null,
      }),
      linkSessionPullRequest: async ({ pullRequest }) =>
        createSessionFactory(clock, 8811).session({ pullRequest }),
      ...options.api,
    }),
  );
  return (
    <PullRequestPanel
      layout={options.layout}
      onExpand={nothing}
      target={target}
      api={api}
      blockedReason={options.blockedReason ?? ''}
      reviewBlockedReason={options.reviewBlockedReason}
      reviewDirectory={PROJECT_DIRECTORY}
      linkedSession={session}
      sendTargetTitle={options.sendTargetTitle ?? ''}
      agentComments={
        options.agentComments ?? {
          title: '',
          blockedReason: 'Open a session first.',
          preferred: false,
          add: () => false,
        }
      }
      onSendToSession={nothing}
      onOpenSession={nothing}
      onOpenCodeReviewSettings={nothing}
      onLinked={setSession}
      onClose={nothing}
    />
  );
};

export const PanelFrame = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-0 flex-1">
    <div className="flex-1" aria-hidden="true" />
    {children}
  </div>
);

export type PanelOptionsFactory = (context: ScenarioContext) => PanelOptions;
