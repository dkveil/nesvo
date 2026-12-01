import type { MergedWorktreeCleanup } from '@nesvo/contracts';
import { CleanupReport } from '@/features/merged-worktree-cleanup/cleanup-report';
import { Panel, PanelStrip } from '@/shared/ui/panel';
import type { ScenarioPlay } from '../scenario';
import { cleanup, dirty, unpushed, worktreeSessions } from './cleanup-fixtures';
import { activate, chooseTab, click, sequence } from './play';
import { scenario } from './scenarios';

import {
  BatchCleanup,
  SingleCleanup,
  type BatchMode,
  type SingleMode,
} from './cleanup-harness';

const confirm: ScenarioPlay = () =>
  click(document, 'Finish after merge', '[role="dialog"] button');
const single = (
  id: string,
  name: string,
  mode: SingleMode,
  play?: ScenarioPlay,
) =>
  scenario(
    `161${id}`,
    name,
    context => <SingleCleanup context={context} mode={mode} />,
    play,
  );
const batchTab: ScenarioPlay = () => chooseTab(document, 'merged');
const chooseRow =
  (index: number): ScenarioPlay =>
  () =>
    activate(document, '[role="dialog"] [role="checkbox"]', index);
const finishBatch: ScenarioPlay = () =>
  click(document, 'Finish 2 sessions', '[role="dialog"] button');
const batch = (
  id: string,
  name: string,
  mode: BatchMode,
  play?: ScenarioPlay,
) =>
  scenario(
    `162${id}`,
    name,
    context => <BatchCleanup context={context} mode={mode} />,
    play ? sequence(batchTab, play) : batchTab,
  );

const report = (
  id: string,
  name: string,
  configure: (
    base: MergedWorktreeCleanup,
  ) => Partial<MergedWorktreeCleanup> = () => ({}),
) =>
  scenario(
    `163${id}`,
    name,
    context => {
      const session = worktreeSessions(context)[0]!;
      return (
        <Panel className="mt-4">
          <PanelStrip className="p-4">
            <CleanupReport
              cleanup={cleanup(session, configure(cleanup(session)))}
            />
          </PanelStrip>
        </Panel>
      );
    },
    undefined,
    'panel',
  );

export const cleanupScenarios = [
  single('a', 'Finish dialog checking worktree', 'loading'),
  single('b', 'Finish dialog ready', 'ready'),
  single('c', 'Finish dialog blocked by local changes', 'blocked'),
  single('d', 'Finish dialog could not load cleanup report', 'read-error'),
  single('e', 'Finish dialog waiting for cleanup', 'finishing', confirm),
  single('f', 'Finish dialog cleanup failed', 'finish-error', confirm),
  single(
    'g',
    'Finish became blocked after confirmation',
    'finish-blocked',
    confirm,
  ),
  batch('a', 'Batch checking linked pull requests', 'empty-loading'),
  batch('b', 'Batch checking remaining worktrees', 'partial-loading'),
  batch('c', 'Batch with no merged worktrees', 'empty'),
  batch('d', 'All eligible worktrees selected', 'ready'),
  batch('e', 'Subset of eligible worktrees selected', 'ready', chooseRow(1)),
  batch(
    'f',
    'No eligible worktrees selected',
    'ready',
    sequence(chooseRow(0), chooseRow(1)),
  ),
  batch('g', 'Batch with a worktree blocked by local changes', 'blocked'),
  batch('h', 'Batch with a worktree read error', 'read-error'),
  batch('i', 'Batch finish in progress', 'finishing', finishBatch),
  batch(
    'j',
    'Batch finished one worktree and failed the other',
    'partial-success',
    finishBatch,
  ),
  batch(
    'k',
    'Batch finished one worktree and blocked the other',
    'finish-blocked',
    finishBatch,
  ),
  batch('l', 'Batch succeeded and closed the dialog', 'success', finishBatch),
  report('a', 'Clean merged worktree, branch will be deleted'),
  report('b', 'Merged worktree, keep the branch', () => ({ branch: 'keep' })),
  report('c', 'Merged worktree, branch already missing', () => ({
    branch: 'missing',
  })),
  report('d', 'Merged from a different branch', base => ({
    branch: 'other-branch',
    pullRequest: { ...base.pullRequest, headRefName: 'team/login-validation' },
  })),
  report('e', 'Pull request still open', base => ({
    branch: 'not-merged',
    blockers: ['not-merged'],
    pullRequest: { ...base.pullRequest, state: 'open' },
  })),
  report('f', 'Pull request closed without merging', base => ({
    branch: 'not-merged',
    blockers: ['not-merged'],
    pullRequest: { ...base.pullRequest, state: 'closed' },
  })),
  report('g', 'Uncommitted files listed', () => dirty),
  report('h', 'Uncommitted file list truncated', () => ({
    ...dirty,
    changesTruncated: true,
  })),
  report('i', 'Unpushed commit listed', () => unpushed),
  report('j', 'Unpushed commit list truncated', () => ({
    ...unpushed,
    unpushedTruncated: true,
  })),
  report('k', 'Ignored files will be removed', () => ({ localFiles: 2 })),
  report('l', 'Cleanup blocked by a busy session', () => ({
    blockers: ['session-busy'],
  })),
  report('m', 'Cleanup blocked by a missing worktree', () => ({
    blockers: ['worktree-unavailable'],
  })),
  report('n', 'Cleanup blocked by local files and commits', () => ({
    ...dirty,
    ...unpushed,
    blockers: ['uncommitted-changes', 'unpushed-commits'],
  })),
];
