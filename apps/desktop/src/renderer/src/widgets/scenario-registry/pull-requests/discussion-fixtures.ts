import type {
  PullRequestThread,
  PullRequestTimelineItem,
} from '@nesvo/contracts';
import type { FixtureClock } from '../fixtures/fixture-clock';

export const loginPath = 'src/login/login-form.tsx';

export const timeline = (clock: FixtureClock): PullRequestTimelineItem[] => [
  {
    kind: 'comment',
    id: 'preview-comment',
    author: { login: 'atlas-preview[bot]', isBot: true },
    body: 'The preview deployment is ready for browser checks.',
    url: 'https://github.com/atlas/atlas-web/pull/42#issuecomment-1',
    createdAt: clock.hoursAgo(3),
  },
  {
    kind: 'review',
    id: 'sam-review',
    author: { login: 'sam.rivera', isBot: false },
    state: 'changes-requested',
    body: 'Could you preserve the error message when the field receives focus?',
    createdAt: clock.hoursAgo(2),
  },
];

export const thread = (
  clock: FixtureClock,
  overrides: Partial<PullRequestThread> = {},
): PullRequestThread => ({
  id: 'login-thread',
  path: loginPath,
  line: 42,
  side: 'right',
  isResolved: false,
  isOutdated: false,
  viewerCanResolve: true,
  viewerCanReply: true,
  comments: [
    {
      id: 'review-comment-1',
      author: { login: 'sam.rivera', isBot: false },
      body: 'Keep the hint available to screen readers after blur.',
      createdAt: clock.hoursAgo(1),
      url: null,
    },
  ],
  ...overrides,
});
