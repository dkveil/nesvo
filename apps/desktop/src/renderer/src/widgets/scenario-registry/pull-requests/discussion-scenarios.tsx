import type { PullRequest, PullRequestThread } from '@nesvo/contracts';
import { TimelineTab } from '@/widgets/pull-request/timeline-tab';
import type { ScenarioContext } from '../scenario';
import { byText, settle, waitFor } from '../scenario-play';
import { details, mixedCheckRuns, reference } from './fixtures';
import { thread, timeline } from './discussion-fixtures';
import type { PanelOptionsFactory } from './panel-harness';
import { panel, tab } from './panel-scenarios';
import {
  activate,
  click,
  fail,
  fill,
  nothing,
  pending,
  sequence,
} from './play';
import { letter, scenario } from './scenarios';

const summary = (
  number: string,
  name: string,
  pullRequest: Partial<PullRequest> = {},
) => panel(number, name, () => ({ pullRequest }));

export const summaryScenarios = [
  ...(['approved', 'changes-requested', 'review-required'] as const).map(
    (reviewDecision, index) =>
      summary(`76${letter(index)}`, `Reviewer decision: ${reviewDecision}`, {
        reviewDecision,
      }),
  ),
  summary('77', 'No reviewers', { reviewers: [] }),
  summary('78', 'No labels', { labels: [] }),
  summary('79', 'Checks and external links', {
    checks: 'failing',
    checkRuns: mixedCheckRuns,
  }),
  summary('80', 'Markdown description'),
  summary('81', 'No description', { body: '' }),
  summary('82', 'Your review on an open pull request'),
  summary('83a', 'Merged pull request summary', { state: 'merged' }),
  summary('83b', 'Closed pull request summary', { state: 'closed' }),
];

const discussion = ({ clock }: ScenarioContext) => ({
  sendTargetTitle: 'Fix login form validation',
  pullRequest: { timeline: timeline(clock) },
});

export const timelineScenarios = [
  panel('84', 'Bot comment and reviewer timeline', discussion, tab('Timeline')),
  panel(
    '85',
    'Review without a comment',
    ({ clock }) => ({
      pullRequest: { timeline: [{ ...timeline(clock)[1]!, body: '' }] },
    }),
    tab('Timeline'),
  ),
  panel('86', 'Empty timeline', undefined, tab('Timeline')),
  scenario('87', 'Timeline comment disabled with reason', ({ clock }) => (
    <TimelineTab
      pullRequest={details(clock, { timeline: timeline(clock) })}
      now={clock.now}
      blockedReason="This computer is offline. Reconnect to write a comment."
      sendReason=""
      commentState={undefined}
      onComment={async () => false}
      onCommentEdit={nothing}
      onSend={nothing}
    />
  )),
  panel('88', 'Timeline discussion actions', discussion, tab('Timeline')),
];

const resolved = (clock: ScenarioContext['clock']) =>
  thread(clock, {
    id: 'resolved-thread',
    isResolved: true,
    line: 45,
  });
const mixed = (clock: ScenarioContext['clock']) => [
  thread(clock),
  resolved(clock),
];
const threadData =
  (
    build: (clock: ScenarioContext['clock']) => PullRequestThread[],
    truncated = false,
  ): PanelOptionsFactory =>
  ({ clock }) => ({
    layout: 'session',
    api: {
      readPullRequestThreads: async () => ({
        reference,
        threads: build(clock),
        truncated,
      }),
    },
    sendTargetTitle: 'Fix login form validation',
  });
const threadsTab = tab('Threads');
const replyBox = sequence(threadsTab, root => click(root, 'Reply'));
const postedReply: PanelOptionsFactory = context => {
  const { clock } = context;
  const original = thread(clock);
  let reply = '';
  return {
    ...threadData(() => [original])(context),
    api: {
      actOnPullRequest: async ({ action, actionId }) => {
        if (action.action === 'reply-thread') reply = action.body;
        return { action: action.action, actionId, detail: null };
      },
      readPullRequestThreads: async () => ({
        reference,
        truncated: false,
        threads: reply
          ? [
              {
                ...original,
                comments: [
                  ...original.comments,
                  {
                    id: 'scenario-posted-reply',
                    author: { login: 'lin.park', isBot: false },
                    body: reply,
                    createdAt: clock.minutesAgo(1),
                    url: null,
                  },
                ],
              },
            ]
          : [original],
      }),
    },
  };
};
const sendHint = sequence(threadsTab, async root => {
  const button = await waitFor(() =>
    byText(root, 'button', 'Send all open threads'),
  );
  const label = button?.getAttribute('aria-describedby');
  if (label) return;
  if (button)
    button.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }),
    );
  await new Promise(resolve => window.setTimeout(resolve, 450));
  await settle();
});

export const threadScenarios = [
  panel(
    '89',
    'Loading review threads',
    () => ({ layout: 'session', api: { readPullRequestThreads: pending } }),
    threadsTab,
  ),
  panel(
    '90',
    'Review threads error',
    () => ({
      layout: 'session',
      api: {
        readPullRequestThreads: () =>
          fail('GitHub could not load review threads.'),
      },
    }),
    threadsTab,
  ),
  panel('91', 'No review threads', () => ({ layout: 'session' }), threadsTab),
  panel('92', 'Open and resolved sections', threadData(mixed), threadsTab),
  panel(
    '93',
    'Review thread list truncated',
    threadData(mixed, true),
    threadsTab,
  ),
  panel(
    '94',
    'No open threads to send',
    threadData(clock => [resolved(clock)]),
    sendHint,
  ),
  panel(
    '95a',
    'Open thread card',
    threadData(clock => [thread(clock)]),
    threadsTab,
  ),
  panel(
    '95b',
    'Resolved thread card',
    threadData(clock => [resolved(clock)]),
    threadsTab,
  ),
  panel(
    '95c',
    'Outdated thread card',
    threadData(clock => [thread(clock, { isOutdated: true })]),
    threadsTab,
  ),
  panel(
    '96',
    'Thread reply box',
    threadData(clock => [thread(clock)]),
    replyBox,
  ),
  panel(
    '97a',
    'Thread with reply and resolve rights',
    threadData(clock => [thread(clock)]),
    threadsTab,
  ),
  panel(
    '97b',
    'Thread with reply rights only',
    threadData(clock => [thread(clock, { viewerCanResolve: false })]),
    threadsTab,
  ),
  panel(
    '97c',
    'Thread with resolve rights only',
    threadData(clock => [thread(clock, { viewerCanReply: false })]),
    threadsTab,
  ),
  panel(
    '97d',
    'Thread without reply or resolve rights',
    threadData(clock => [
      thread(clock, { viewerCanReply: false, viewerCanResolve: false }),
    ]),
    threadsTab,
  ),
  panel(
    '98',
    'Thread reply posted',
    postedReply,
    sequence(
      replyBox,
      root => fill(root, 'Reply', 'The error now stays linked to the field.'),
      root => activate(root, 'button[aria-label="Reply"][type="submit"]'),
    ),
  ),
];
