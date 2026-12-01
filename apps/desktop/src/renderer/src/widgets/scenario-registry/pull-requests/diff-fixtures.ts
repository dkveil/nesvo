import type { PullRequestFile, PullRequestFiles } from '@nesvo/contracts';
import { FIXTURE_COMMIT } from '../fixtures/fixture-id';
import { loginPath } from './discussion-fixtures';
import { reference } from './fixtures';

export const loginFile: PullRequestFile = {
  path: loginPath,
  previousPath: null,
  status: 'modified',
  additions: 2,
  deletions: 1,
  patch: [
    '@@ -41,3 +41,4 @@',
    ' const valid = isValidEmail(email);',
    '-const showError = !valid;',
    '+const showError = touched && !valid;',
    '+const error = showError ? "Enter a valid email address." : "";',
    ' return <EmailField error={error} />;',
  ].join('\n'),
  patchTruncated: false,
};
const docsFile: PullRequestFile = {
  path: 'docs/login.md',
  previousPath: null,
  status: 'modified',
  additions: 1,
  deletions: 0,
  patch: '@@ -1 +1,2 @@\n # Login\n+Validation runs on blur.',
  patchTruncated: false,
};

export const changedFiles = (
  overrides: Partial<PullRequestFiles> = {},
): PullRequestFiles => ({
  reference,
  headSha: FIXTURE_COMMIT,
  files: [
    loginFile,
    docsFile,
    {
      ...docsFile,
      path: 'src/login/login-form.test.tsx',
      patch:
        '@@ -1 +1,2 @@\n describe("Login form", () => {\n+  test("validates the field on blur");',
    },
  ],
  truncated: false,
  ...overrides,
});
