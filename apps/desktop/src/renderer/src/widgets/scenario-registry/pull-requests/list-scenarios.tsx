import { codeReviewLimits, type PullRequestSummary } from '@nesvo/contracts';
import { ListGroup } from '@/shared/ui/list-group';
import { PullRequestRow } from '@/widgets/pull-requests/pull-request-row';
import { RepositorySourcePicker } from '@/widgets/pull-requests/repository-source-picker';
import type { PullRequestSource } from '@/widgets/pull-requests/pull-request-source';
import {
  readExcludedRepositories,
  saveExcludedRepositories,
} from '@/widgets/pull-requests/source-preference';
import { FIXTURE_REPOSITORY } from '../fixtures/pull-requests';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { pressKey, query, settle } from '../scenario-play';
import { ListHarness, type ListMode } from './list-harness';
import type { ScenarioContext, ScenarioPlay } from '../scenario';
import { reference, secondRepository, summary, tracked } from './fixtures';
import {
  activate,
  click,
  clickLabel,
  fill,
  menu,
  nothing,
  sequence,
} from './play';
import { letter, scenario } from './scenarios';

const list = (
  number: string,
  name: string,
  mode: ListMode = 'default',
  play?: ScenarioPlay,
) =>
  scenario(
    number,
    name,
    context => <ListHarness context={context} mode={mode} story={number} />,
    play,
  );

const scope =
  (name: string): ScenarioPlay =>
  root =>
    click(root, name, '[role="radio"]');
const enterSelection: ScenarioPlay = root =>
  clickLabel(root, 'Select pull requests to review');
const selectRows =
  (count: number): ScenarioPlay =>
  async root => {
    await enterSelection(root);
    for (let index = 0; index < count; index++)
      await activate(root, '[role="checkbox"]', index);
  };
const startReviews = sequence(
  selectRows(2),
  root => click(root, 'Review with agent'),
  () => click(document, 'Start 2 reviews'),
);
const search =
  (value: string): ScenarioPlay =>
  root =>
    fill(root, 'Search pull requests', value);
const referenceInput =
  (value: string): ScenarioPlay =>
  root =>
    fill(root, 'Open pull requests by link or number', value);
const openReferences = (value: string) =>
  sequence(referenceInput(value), root => click(root, 'Open', 'form button'));
const filterRepositories =
  (count: number, close = false): ScenarioPlay =>
  async root => {
    const host = query(root, '[data-gallery-host]')?.dataset.galleryHost;
    if (!host) throw new Error('The gallery computer is unavailable');
    const excluded = readExcludedRepositories(host);
    try {
      await menu(root, 'Filter repositories');
      for (let index = 0; index < count; index++)
        await activate(document, '[role="menuitemcheckbox"]', index);
      if (close)
        pressKey(query(document, '[role="menuitemcheckbox"]'), 'Escape');
      await settle();
    } finally {
      if (count) saveExcludedRepositories(host, excluded);
    }
  };

const rowStates: [string, Partial<PullRequestSummary>][] = [
  ['Open', {}],
  ['Draft', { isDraft: true }],
  ['Merged', { state: 'merged' }],
  ['Closed', { state: 'closed' }],
];
const checkStates: PullRequestSummary['checks'][] = [
  'none',
  'pending',
  'passing',
  'failing',
];

const row = (
  number: string,
  name: string,
  overrides: Partial<PullRequestSummary>,
) =>
  scenario(
    number,
    name,
    ({ clock }) => (
      <div className="p-6">
        <ListGroup>
          <PullRequestRow
            pullRequest={summary(clock, 42, overrides)}
            now={clock.now}
            selected={false}
            onOpen={nothing}
          />
        </ListGroup>
      </div>
    ),
    undefined,
    'panel',
  );

const sources = (
  clock: ScenarioContext['clock'],
): [string, PullRequestSource][] => [
  ['All', { kind: 'all' }],
  ['Tracked', { kind: 'tracked', tracked: tracked(clock)[0]! }],
  ['Folder', { kind: 'folder' }],
  ['Repository', { kind: 'repository', repository: secondRepository }],
  ['Pending', { kind: 'pending' }],
  ['None', { kind: 'none' }],
];

const sourcePicker = (index: number) =>
  scenario(
    `38${letter(index)}`,
    `Repository source: ${['All', 'Tracked', 'Folder', 'Repository', 'Pending', 'None'][index]}`,
    ({ clock }) => (
      <div className="flex p-6">
        <RepositorySourcePicker
          source={sources(clock)[index]![1]}
          tracked={tracked(clock)}
          directory={PROJECT_DIRECTORY}
          folderRepository={null}
          canTrack
          onSelect={nothing}
          onTrack={nothing}
        />
      </div>
    ),
    undefined,
    'panel',
  );

export const listScenarios = [
  list('01', 'List, filters and rows'),
  ...rowStates.map(([name, overrides], index) =>
    row(`02${letter(index)}`, `Row state: ${name}`, overrides),
  ),
  ...checkStates.map((checks, index) =>
    row(`03${letter(index)}`, `Row checks: ${checks}`, { checks }),
  ),
  row('04', 'Unknown author', { author: null }),
  list('05', 'Repository prefixes in All repositories', 'all'),
  row('06', 'Long title and branch names', {
    title:
      'Update the account settings lookup to use the new authorization callback when the saved form contains a stale session identifier',
    headRefName:
      'refactor/account-settings-authorization-callback-for-stale-session-identifiers',
    baseRefName: 'release/nearly-ready-for-end-to-end-validation',
  }),
  scenario(
    '07',
    'Selected row with open side panel',
    context => (
      <ListHarness context={context} mode="default" story="07" openPanel />
    ),
    root =>
      clickLabel(
        root,
        'Open pull request #42: Validate the login form on blur',
      ),
  ),
  list('08', 'Selection mode', 'default', enterSelection),
  list('09', 'Two pull requests selected', 'default', selectRows(2)),
  list(
    '10',
    'Bulk review limit',
    'bulk',
    selectRows(codeReviewLimits.bulkReviews),
  ),
  list('11', 'Starting selected reviews', 'review-pending', startReviews),
  list('12', 'Selected reviews started', 'default', startReviews),
  list('13', 'Pull request scope control'),
  list('14', 'Search without matches', 'default', search('missing-route')),
  list(
    '15',
    'No authored pull requests in one repository',
    'default',
    scope('Authored'),
  ),
  list(
    '16',
    'No authored pull requests across repositories',
    'all',
    scope('Authored'),
  ),
  list('17', 'No review requests', 'default', scope('Review requested')),
  list('18', 'No open pull requests', 'empty'),
  list(
    '19',
    'All tracked repositories filtered out',
    'all',
    filterRepositories(2, true),
  ),
  list('20', 'Loading repositories', 'pending-repos'),
  list('21', 'Loading pull requests', 'pending-list'),
  list('22', 'Refreshing pull requests', 'refresh', root =>
    clickLabel(root, 'Refresh pull requests'),
  ),
  list('23', 'No repository with tracking available', 'no-repos'),
  list(
    '24',
    'No repository without tracking available',
    'unsupported-tracking',
  ),
  list('25', 'Folder is not a GitHub repository', 'non-github'),
  list('26', 'List error with details disclosed', 'error', root =>
    click(root, 'Details', 'button,summary'),
  ),
  list('27', 'All tracked pull requests failed to load', 'all-error'),
  list('28', 'Partial repository failure', 'partial'),
  list('29a', 'Single repository list truncated', 'truncated-single'),
  list('29b', 'Tracked repositories list truncated', 'truncated'),
  list('30', 'Computer offline', 'offline'),
  list(
    '31',
    'Valid pull request link',
    'default',
    referenceInput(
      `https://github.com/${FIXTURE_REPOSITORY}/pull/${reference.number}`,
    ),
  ),
  list(
    '32',
    'Invalid pull request reference',
    'default',
    openReferences('invalid-link'),
  ),
  list(
    '33',
    'Number entered without a repository',
    'no-repos',
    openReferences('#42'),
  ),
  list(
    '34',
    'Opening a batch of pull requests',
    'batch-pending',
    openReferences('#42 #43'),
  ),
  list(
    '35',
    'Batch references failed to open',
    'batch-error',
    openReferences('#42 #43'),
  ),
  list('36', 'Batch pull requests added', 'default', openReferences('#48 #49')),
  list('37', 'Computer selection', 'multi-host', root =>
    menu(root, 'Computer'),
  ),
  ...Array.from({ length: 6 }, (_, index) => sourcePicker(index)),
  list('39', 'Repository source menu', 'all', async root => {
    await clickLabel(root, 'Repository');
    await settle();
  }),
  list(
    '40a',
    'All repositories included in filter menu',
    'all',
    filterRepositories(0),
  ),
  list(
    '40b',
    'Subset of repositories included in filter menu',
    'all',
    filterRepositories(1),
  ),
  scenario('42', 'Pull requests pane without a side panel', context => (
    <ListHarness context={context} mode="default" story="42" pane />
  )),
];
