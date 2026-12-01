import type {
  MergedWorktreeCleanup,
  MergedWorktreeFinish,
} from '@nesvo/contracts';
import type { Session } from '@/entities/session';
import { FIXTURE_COMMIT } from '../fixtures/fixture-id';
import { createSessionFactory, PROJECT_DIRECTORY } from '../fixtures/sessions';
import type { ScenarioContext } from '../scenario';
import { reference } from './fixtures';

export const worktreeSessions = ({ clock }: ScenarioContext) => {
  const factory = createSessionFactory(clock, 8822);
  return [
    'Fix login form validation',
    'Restore the account settings shortcut',
    'Document retry behavior',
  ].map((title, index) =>
    factory.session({
      title,
      pullRequest: { ...reference, number: reference.number + index },
      worktree: {
        projectDirectory: PROJECT_DIRECTORY,
        branch: index === 0 ? 'fix/login-validation' : `fix/atlas-${index}`,
        base: FIXTURE_COMMIT,
        state: 'active',
      },
    }),
  );
};

export const cleanup = (
  session: Session,
  overrides: Partial<MergedWorktreeCleanup> = {},
): MergedWorktreeCleanup => ({
  sessionId: session.id,
  pullRequest: {
    reference: session.pullRequest!,
    state: 'merged',
    headRefName: session.worktree!.branch,
    headSha: FIXTURE_COMMIT,
  },
  worktree: { branch: session.worktree!.branch, state: 'active' },
  branch: 'delete',
  changes: [],
  changesTruncated: false,
  unpushed: [],
  unpushedTruncated: false,
  localFiles: 0,
  blockers: [],
  ...overrides,
});

export const dirty = {
  blockers: ['uncommitted-changes'],
  changes: ['src/login/login-form.tsx', 'src/login/login-form.test.tsx'],
} satisfies Partial<MergedWorktreeCleanup>;

export const unpushed = {
  blockers: ['unpushed-commits'],
  unpushed: [
    { sha: FIXTURE_COMMIT, subject: 'Handle cancelled validation requests' },
  ],
} satisfies Partial<MergedWorktreeCleanup>;

export const finished = (session: Session): MergedWorktreeFinish => ({
  outcome: 'finished',
  branchDeleted: true,
  archived: true,
  cleanup: cleanup(session, {
    worktree: { ...cleanup(session).worktree, state: 'removed' },
  }),
});

export const changedAfterRead = (session: Session): MergedWorktreeFinish => ({
  outcome: 'blocked',
  branchDeleted: false,
  archived: false,
  cleanup: cleanup(session, dirty),
});
