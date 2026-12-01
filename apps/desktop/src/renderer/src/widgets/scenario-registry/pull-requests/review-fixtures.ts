import type { DesktopReviewDraft, ReviewDraftFinding } from '@nesvo/contracts';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { fixtureId, FIXTURE_COMMIT } from '../fixtures/fixture-id';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { reference, reviewSettings } from './fixtures';
import { loginPath } from './discussion-fixtures';

export const finding = (
  overrides: Partial<ReviewDraftFinding> = {},
): ReviewDraftFinding => ({
  id: fixtureId(8803, 1),
  path: loginPath,
  startLine: 42,
  endLine: 43,
  severity: 'major',
  type: 'suggestion',
  body: 'Keep the validation hint in the DOM so assistive technology can follow the description reference.',
  suggestion: '<p id="email-error" hidden={!showError}>{error}</p>',
  state: 'kept',
  edited: false,
  ...overrides,
});

export const reviewDraft = (
  clock: FixtureClock,
  overrides: Partial<DesktopReviewDraft> = {},
): DesktopReviewDraft => {
  const { revision, createdAt, updatedAt, ...profile } =
    reviewSettings(clock).profiles[0]!;
  return {
    id: fixtureId(8803, 2),
    revision,
    hostId: 'local',
    reference,
    title: 'Validate the login form on blur',
    directory: PROJECT_DIRECTORY,
    profile,
    sessionId: fixtureId(8803, 3),
    scheduledJobId: null,
    headSha: FIXTURE_COMMIT,
    status: 'ready',
    error: null,
    summary:
      'The form now validates on blur. The draft identifies one accessibility issue in the updated error handling.',
    findings: [finding()],
    filtered: 0,
    published: null,
    createdAt,
    updatedAt,
    ...overrides,
  };
};
