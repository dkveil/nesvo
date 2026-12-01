import type { WorkspaceStore } from '@/pages/workspace/model/types';
import { PullRequestSidePanel } from '@/pages/workspace/pull-requests/pull-request-side-panel';
import { fixtureId } from '../fixtures/fixture-id';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import type { ScenarioContext } from '../scenario';
import { details, reference } from './fixtures';
import { PanelFrame } from './panel-harness';
import { nothing } from './play';
import { ScopedPreload } from './scoped-preload';

const target = { hostId: fixtureId(8809, 43), reference };

export const OlderHostSidePanel = ({ clock }: ScenarioContext) => {
  const api = stubApi({ readPullRequest: async () => details(clock) });
  return (
    <ScopedPreload preload={api}>
      <PanelFrame>
        <PullRequestSidePanel
          panel="pull-request"
          pullRequestTarget={target}
          creating={false}
          pullRequestsView
          browsing={false}
          selected={undefined}
          pullRequestApi={() => api}
          closeDiff={nothing}
          pullRequestLayout="surface"
          openPullRequestSurface={nothing}
          pullRequestBlockedReason={() => ''}
          agentReviewBlockedReason={() =>
            'Update this computer’s Nesvo host and reconnect to review pull requests with an agent.'
          }
          reviewDirectory={PROJECT_DIRECTORY}
          select={nothing}
          setSettingsPage={nothing}
          checkoutSession={null}
          threadTarget={null}
          sendToSession={nothing}
          agentCommentsFor={() => ({
            title: '',
            blockedReason: 'Open a session first.',
            preferred: false,
            add: () => false,
          })}
          linkedSessions={[]}
          selectedKey=""
          selectNow={nothing}
          setPanel={nothing}
          store={{ merge: nothing } as unknown as WorkspaceStore}
        />
      </PanelFrame>
    </ScopedPreload>
  );
};
