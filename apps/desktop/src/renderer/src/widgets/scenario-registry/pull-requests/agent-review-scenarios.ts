import type { DesktopApi, DesktopReviewDraft } from '@nesvo/contracts';
import { fixtureId } from '../fixtures/fixture-id';
import { focusVisible, pressKey, settle, waitFor } from '../scenario-play';
import type { ScenarioPlay } from '../scenario';
import type { PanelOptionsFactory } from './panel-harness';
import { panel, staleHeadSha, tab } from './panel-scenarios';
import { click, clickLabel, fail, findText, pending, sequence } from './play';
import { finding, reviewDraft } from './review-fixtures';
import { letter } from './scenarios';

const agentTab = tab('Agent review');
const agent = (
  number: string,
  name: string,
  options?: PanelOptionsFactory,
  play?: ScenarioPlay,
) => panel(number, name, options, play ? sequence(agentTab, play) : agentTab);

const draft =
  (
    overrides: Partial<DesktopReviewDraft> = {},
    api: Partial<DesktopApi> = {},
  ): PanelOptionsFactory =>
  ({ clock }) => ({
    api: {
      listPullRequestReviews: async () => [reviewDraft(clock, overrides)],
      ...api,
    },
  });

const waiting = (
  status: DesktopReviewDraft['status'],
  error: string | null = null,
) => draft({ status, error, findings: [], summary: null });

const openDraftSelector: ScenarioPlay = root =>
  clickLabel(root, 'Agent review');
const discardOtherDraft = 'scenario-discard-review';
const multipleDrafts =
  (withDiscard = false): PanelOptionsFactory =>
  ({ clock }) => {
    const first = reviewDraft(clock);
    const second = reviewDraft(clock, {
      id: fixtureId(8803, 4),
      profile: { ...first.profile, name: 'Accessibility review' },
      createdAt: clock.daysAgo(6),
    });
    return {
      api: {
        listPullRequestReviews: async () => [first, second],
        ...(withDiscard
          ? {
              subscribe: listener => {
                const discard = () =>
                  listener({
                    type: 'pull-request-review-changed',
                    draft: {
                      ...second,
                      status: 'discarded',
                      revision: second.revision + 1,
                    },
                  });
                document.addEventListener(discardOtherDraft, discard);
                return () =>
                  document.removeEventListener(discardOtherDraft, discard);
              },
            }
          : {}),
      },
    };
  };
const selectSecondDraft = sequence(openDraftSelector, async () => {
  const option = await waitFor(() =>
    [...document.querySelectorAll('[role="option"]')].find(item =>
      item.textContent?.startsWith('Accessibility review'),
    ),
  );
  if (!option) throw new Error('The accessibility draft is unavailable');
  pressKey(option, 'Enter');
  await settle();
  document.dispatchEvent(new Event(discardOtherDraft));
});

const publish: ScenarioPlay = root => click(root, 'Publish 1 finding');
const noPublishHint: ScenarioPlay = async root => {
  const button = await waitFor(() =>
    findText(root, 'button', 'Publish review'),
  );
  focusVisible(button?.closest('[tabindex="0"]') ?? null);
  await settle();
};

export const agentReviewScenarios = [
  agent('120', 'Agent review blocked', () => ({
    reviewBlockedReason:
      'Update this computer’s Nesvo host and reconnect to review pull requests with an agent.',
  })),
  agent('121', 'Loading agent review drafts', () => ({
    api: { listPullRequestReviews: pending },
  })),
  agent('122', 'Agent review load error', () => ({
    api: {
      listPullRequestReviews: () =>
        fail('Could not load review drafts from this computer.'),
    },
  })),
  agent('123', 'No agent review yet'),
  agent('124', 'Agent review queued', waiting('queued')),
  agent('125', 'Agent review running', waiting('running')),
  ...(
    [
      ['failed', 'The agent exited before it saved a review.'],
      [
        'invalid',
        'The agent returned findings that did not match the review schema.',
      ],
      ['interrupted', 'The host disconnected before the review finished.'],
    ] as const
  ).map(([status, error], index) =>
    agent(
      `126${letter(index)}`,
      `Agent review ${status}`,
      waiting(status, error),
    ),
  ),
  agent('127', 'Ready agent review with findings', draft()),
  agent(
    '128',
    'Ready draft with a warning',
    draft({
      error: 'One suggested line could not be matched to the reviewed diff.',
    }),
  ),
  agent('129', 'Published agent review', ({ clock }) =>
    draft({
      status: 'published',
      published: {
        actionId: fixtureId(8803, 5),
        event: 'comment',
        inline: 1,
        inBody: 0,
        headMoved: false,
        at: clock.minutesAgo(15),
      },
    })({ clock }),
  ),
  agent(
    '130',
    'Discarded draft still selected after host update',
    multipleDrafts(true),
    selectSecondDraft,
  ),
  agent(
    '131',
    'Agent review head moved warning',
    draft({ headSha: staleHeadSha }),
  ),
  agent('132', 'Agent review summary', draft({ findings: [] })),
  agent(
    '133',
    'Agent found nothing to report',
    draft({ findings: [], summary: null }),
  ),
  agent('134', 'Review findings filtered out', draft({ filtered: 3 })),
  agent(
    '135',
    'Multiple review drafts selector',
    multipleDrafts(),
    openDraftSelector,
  ),
  agent('136', 'Open the agent review session', draft()),
  panel('137', 'Start review dialog', undefined, root =>
    clickLabel(root, 'Review with agent'),
  ),
  agent(
    '138',
    'Save finding as a review rule',
    draft({ findings: [finding({ edited: true })] }),
    root => click(root, 'Save as rule'),
  ),
  agent(
    '139',
    'Agent review action failed',
    draft(
      {},
      {
        discardPullRequestReview: () =>
          fail(
            'The draft changed on another computer. Refresh before discarding it.',
          ),
      },
    ),
    root => click(root, 'Discard draft'),
  ),
  agent('140', 'Read a review finding with suggested code', draft()),
  agent('141', 'Edit a review finding', draft(), root => click(root, 'Edit')),
  agent(
    '142',
    'Edited review finding marker',
    draft({ findings: [finding({ edited: true })] }),
  ),
  agent(
    '143',
    'Discarded review finding',
    draft({ findings: [finding({ state: 'discarded' })] }),
  ),
  agent(
    '144a',
    'Finding is read-only after publishing',
    draft({ status: 'published' }),
  ),
  agent(
    '144b',
    'Finding is read-only in a discarded draft',
    multipleDrafts(true),
    selectSecondDraft,
  ),
  agent('145', 'Publish bar with a kept finding', draft()),
  agent(
    '146',
    'Nothing selected to publish',
    draft({ findings: [finding({ state: 'pending' })] }),
    noPublishHint,
  ),
  agent(
    '147',
    'Publishing a review failed',
    draft(
      {},
      {
        publishPullRequestReview: () =>
          fail('GitHub refused to publish this review.'),
      },
    ),
    publish,
  ),
  agent(
    '148',
    'Publishing outcome unknown',
    draft(
      {},
      {
        publishPullRequestReview: () =>
          fail('Host timed out while publishing.'),
      },
    ),
    publish,
  ),
  agent(
    '149',
    'Confirm publishing against an older commit',
    ({ clock }) =>
      draft(
        {},
        {
          publishPullRequestReview: async () => ({
            status: 'head-moved',
            currentHeadSha: staleHeadSha,
            draft: reviewDraft(clock),
          }),
        },
      )({ clock }),
    publish,
  ),
];
