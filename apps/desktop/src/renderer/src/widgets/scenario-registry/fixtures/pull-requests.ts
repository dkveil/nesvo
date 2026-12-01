import { pullRequestSchema, type PullRequest } from '@nesvo/contracts';
import type { FixtureClock } from './fixture-clock';
import { FIXTURE_COMMIT } from './fixture-id';

export const FIXTURE_REPOSITORY = 'atlas/atlas-web';

type PullRequestOverrides = Partial<
  Pick<PullRequest, 'state' | 'isDraft' | 'checks' | 'title' | 'reviewDecision'>
>;

export const buildPullRequest = (
  clock: FixtureClock,
  number: number,
  overrides: PullRequestOverrides = {},
): PullRequest =>
  pullRequestSchema.parse({
    repository: FIXTURE_REPOSITORY,
    number,
    title: 'Validate the login form on blur',
    url: `https://github.com/${FIXTURE_REPOSITORY}/pull/${number}`,
    state: 'open',
    isDraft: false,
    author: { login: 'dev', isBot: false },
    headRefName: `nesvo/login-${number}`,
    baseRefName: 'main',
    additions: 42,
    deletions: 7,
    checks: 'passing',
    reviewDecision: 'review-required',
    updatedAt: clock.minutesAgo(12),
    body: '',
    headSha: FIXTURE_COMMIT,
    changedFiles: 3,
    mergeable: 'mergeable',
    mergeStateStatus: 'CLEAN',
    reviewers: [],
    labels: [],
    checkRuns: [],
    commits: [],
    timeline: [],
    viewerCanMerge: true,
    viewerCanReview: true,
    allowedMergeMethods: ['squash'],
    ...overrides,
  });
