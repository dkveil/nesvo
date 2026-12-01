import type {
  CodeReviewSettings,
  PullRequest,
  PullRequestSummary,
  TrackedRepository,
} from '@nesvo/contracts';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { fixtureId } from '../fixtures/fixture-id';
import {
  buildPullRequest,
  FIXTURE_REPOSITORY,
} from '../fixtures/pull-requests';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';

export const reference = { repository: FIXTURE_REPOSITORY, number: 42 };
export const secondRepository = 'atlas/atlas-api';

export const mixedCheckRuns: PullRequest['checkRuns'] = [
  {
    name: 'Typecheck',
    status: 'completed',
    conclusion: 'success',
    url: 'https://github.com/atlas/atlas-web/actions/runs/42',
  },
  {
    name: 'Browser smoke',
    status: 'completed',
    conclusion: 'failure',
    url: 'https://github.com/atlas/atlas-web/actions/runs/43',
  },
  { name: 'Accessibility', status: 'queued', conclusion: null, url: null },
];

const checksFor = (checks: PullRequest['checks']): PullRequest['checkRuns'] => {
  if (checks === 'none') return [];
  const [typecheck, browser, accessibility] = mixedCheckRuns;
  return [
    typecheck!,
    { ...browser!, conclusion: checks === 'failing' ? 'failure' : 'success' },
    checks === 'pending'
      ? accessibility!
      : { ...accessibility!, status: 'completed', conclusion: 'success' },
  ];
};

export const details = (
  clock: FixtureClock,
  overrides: Partial<PullRequest> = {},
  number = reference.number,
): PullRequest => ({
  ...buildPullRequest(clock, number),
  author: { login: 'lin.park', isBot: false },
  headRefName: 'fix/login-validation',
  allowedMergeMethods: ['squash', 'merge', 'rebase'],
  labels: ['bug', 'forms'],
  reviewers: [{ login: 'sam.rivera', isBot: false }],
  checkRuns: checksFor(overrides.checks ?? 'passing'),
  body: 'Validate the email field after it loses focus.\n\n- Keep the error associated with the field.\n- Clear the error when the user corrects the address.\n\nSee `login-form.tsx` for the event handlers.',
  ...overrides,
});

export const summary = (
  clock: FixtureClock,
  number: number,
  overrides: Partial<PullRequestSummary> = {},
): PullRequestSummary => {
  const {
    repository,
    title,
    url,
    state,
    isDraft,
    author,
    headRefName,
    baseRefName,
    additions,
    deletions,
    checks,
    reviewDecision,
    updatedAt,
  } = details(clock, {}, number);
  return {
    repository,
    number,
    title,
    url,
    state,
    isDraft,
    author,
    headRefName,
    baseRefName,
    additions,
    deletions,
    checks,
    reviewDecision,
    updatedAt,
    ...overrides,
  };
};

export const tracked = (clock: FixtureClock): TrackedRepository[] =>
  [FIXTURE_REPOSITORY, secondRepository].map((repository, index) => ({
    id: fixtureId(8800, index + 1),
    repository,
    directory: index === 0 ? PROJECT_DIRECTORY : null,
    addedAt: clock.daysAgo(4),
  }));

export const reviewSettings = (clock: FixtureClock): CodeReviewSettings => ({
  profiles: [
    {
      id: fixtureId(8801, 1),
      name: 'Application review',
      provider: 'Codex',
      model: 'default',
      effort: null,
      revision: 1,
      findingTypes: ['comment', 'suggestion'],
      minimumSeverity: 'minor',
      maxFindings: 10,
      tone: 'neutral',
      language: 'English',
      includeSummary: true,
      createdAt: clock.daysAgo(4),
      updatedAt: clock.daysAgo(4),
    },
  ],
  conventions: [],
});
