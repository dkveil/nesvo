import type { PullRequestFile, PullRequestThread } from '@nesvo/contracts';
import {
  readFileListOpen,
  saveFileListOpen,
} from '@/widgets/pull-request/file-list-preference';
import { query, typeInto, waitFor } from '../scenario-play';
import type { ScenarioContext, ScenarioPlay } from '../scenario';
import { changedFiles, loginFile } from './diff-fixtures';
import { loginPath, thread } from './discussion-fixtures';
import { reference } from './fixtures';
import type { PanelOptionsFactory } from './panel-harness';
import { panel, staleHeadSha, tab } from './panel-scenarios';
import { click, clickLabel, fail, pending, sequence } from './play';

const apiData =
  (
    files = changedFiles(),
    threads: (
      clock: ScenarioContext['clock'],
    ) => PullRequestThread[] = () => [],
  ): PanelOptionsFactory =>
  ({ clock }) => ({
    pullRequest: {
      changedFiles: files.truncated
        ? files.files.length + 12
        : files.files.length,
      additions: files.files.reduce((count, file) => count + file.additions, 0),
      deletions: files.files.reduce((count, file) => count + file.deletions, 0),
    },
    api: {
      readPullRequestFiles: async () => files,
      readPullRequestThreads: async () => ({
        reference,
        threads: threads(clock),
        truncated: false,
      }),
    },
  });

const codeTab = tab('Code');
const code = (
  number: string,
  name: string,
  options = apiData(),
  play?: ScenarioPlay,
) =>
  panel(number, name, options, async root => {
    const prior = readFileListOpen();
    saveFileListOpen(true);
    try {
      await codeTab(root);
      await waitFor(() =>
        query(root, '[data-state="active"][role="tabpanel"]'),
      );
      await play?.(root);
    } finally {
      saveFileListOpen(prior);
    }
  });

const justFile = (file: Partial<PullRequestFile>) =>
  apiData(changedFiles({ files: [{ ...loginFile, ...file }] }));

const agent =
  (accept: boolean): PanelOptionsFactory =>
  context => ({
    ...apiData()(context),
    agentComments: {
      title: 'Fix login form validation',
      blockedReason: '',
      preferred: false,
      add: () => accept,
    },
  });

const openDraft: ScenarioPlay = async root => {
  const line = await waitFor(() =>
    query(root, 'diffs-container')?.shadowRoot?.querySelector(
      '[data-column-number="42"]',
    ),
  );
  if (!line) throw new Error('The diff line is unavailable');
  line.dispatchEvent(
    new PointerEvent('pointermove', {
      bubbles: true,
      composed: true,
      pointerType: 'mouse',
    }),
  );
  await clickLabel(root, 'Comment on this line');
  const field = await waitFor(() =>
    query(root, '[data-diff-comment] textarea'),
  );
  if (!field) throw new Error('The line comment field is unavailable');
  typeInto(field, 'Should we keep the error available to screen readers?');
};
const chooseAgent = sequence(openDraft, root =>
  click(root, 'Send to agent', '[role="radio"]'),
);
const sendToAgent = sequence(chooseAgent, root =>
  click(root, 'Send to agent', '[data-diff-comment] button[type="submit"]'),
);

export const codeScenarios = [
  code('99', 'Loading changed files', () => ({
    api: { readPullRequestFiles: pending },
  })),
  code('100', 'Changed files error', () => ({
    api: {
      readPullRequestFiles: () => fail('GitHub could not load changed files.'),
    },
  })),
  code('101', 'File list and numbered diffs'),
  code('102', 'File list hidden', undefined, root =>
    clickLabel(root, 'Hide changed files'),
  ),
  code(
    '103',
    'Changed file list truncated',
    apiData(changedFiles({ truncated: true })),
  ),
  code('104', 'Threads unavailable in Code', context => ({
    api: {
      ...apiData()(context).api,
      readPullRequestThreads: () =>
        fail('Review threads are unavailable on this host.'),
    },
  })),
  code(
    '105',
    'Renamed file with previous path',
    justFile({ status: 'renamed', previousPath: 'src/login/email-form.tsx' }),
  ),
  code(
    '106',
    'File with one inline thread',
    apiData(changedFiles(), clock => [thread(clock)]),
  ),
  code('107', 'File marked viewed', undefined, root =>
    clickLabel(root, `Mark ${loginPath} as viewed`),
  ),
  code('108', 'File patch truncated', justFile({ patchTruncated: true })),
  code(
    '109',
    'Binary file has no text diff',
    justFile({ path: 'public/form-preview.png', patch: null }),
  ),
  code(
    '110',
    'Raw patch without numbered lines',
    justFile({
      patch:
        '@@ -41,3 +41,3 @@\n-const showError = !valid;\n+const showError = touched && !valid;',
    }),
  ),
  code('111', 'Diff in fullscreen', undefined, root =>
    clickLabel(root, `Open ${loginPath} in fullscreen`),
  ),
  code('112', 'Draft comment on a diff line', undefined, openDraft),
  code('113a', 'Line comment for a GitHub review', agent(true), openDraft),
  code('113b', 'Line comment for the agent', agent(true), chooseAgent),
  code('114', 'Agent code comment limit reached', agent(false), sendToAgent),
  code(
    '115',
    'Comment added to the session composer',
    agent(true),
    sendToAgent,
  ),
  code(
    '116',
    'Diff is for a stale revision',
    apiData(changedFiles({ headSha: staleHeadSha })),
  ),
  code(
    '117',
    'Detached thread on a changed file',
    apiData(changedFiles(), clock => [
      thread(clock, { line: 12, isOutdated: true }),
    ]),
  ),
  code(
    '118',
    'Other review threads for an unlisted file',
    apiData(changedFiles(), clock => [
      thread(clock, { path: 'src/login/form-errors.ts' }),
    ]),
  ),
  code('119', 'No changed files', apiData(changedFiles({ files: [] }))),
];

export const composerScenarios = [
  panel(
    '150',
    'Comments target the session composer',
    () => ({ sendTargetTitle: 'Fix login form validation' }),
    tab('Timeline'),
  ),
];
