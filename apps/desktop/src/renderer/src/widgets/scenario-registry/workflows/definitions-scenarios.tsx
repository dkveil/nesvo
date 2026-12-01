import { StatusMessage } from '@/shared/ui/status-message';
import type { Scenario } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { byText, focusVisible, press, query, waitFor } from '../scenario-play';
import { failingCatalog, loaded, pendingCatalog } from './catalog-sources';
import { DefinitionsHarness } from './definitions-harness';
import {
  buildCatalog,
  buildStep,
  buildWorkflow,
  catalogIssues,
  codeReview,
  ownerApproval,
  releaseWorkflow,
  standardWorkflow,
  typecheck,
  unitTests,
} from './workflow-catalog';

const PAGE_HEIGHT = 760;

const securityReview = buildStep('security-review', 'agent', 'pre-done', {
  skill: 'code-review',
  timeout: '30m',
  retries: 2,
  on_fail: 'fix',
  needs: ['browser', 'env:GITHUB_TOKEN'],
  body: 'Review the diff for secrets, injection and unsafe defaults.\nReturn fail with a finding per issue.',
  notes: ['Inherits the project browser setting.'],
});

const waitForChecks = buildStep('wait-for-checks', 'wait-ci', 'pre-push', {
  poll_interval: '30s',
});

const diffProbe = buildStep('diff-probe', 'probe', 'pre-done', {
  probe: 'secrets',
});

const auditWorkflow = buildWorkflow(
  'security-audit',
  [typecheck, securityReview, diffProbe, ownerApproval, waitForChecks],
  { description: 'Security review with a secrets probe before push.' },
);

const waitForRow = (root: HTMLElement, selector: string) =>
  waitFor(() => query(root, selector));

const clickRow = async (root: HTMLElement, selector: string) => {
  const row = await waitForRow(root, selector);
  press(row?.querySelector('button') ?? row);
};

const openLocations = async (root: HTMLElement) => {
  const summary = await waitFor(() =>
    byText(root, 'summary', 'Workflow locations'),
  );
  summary?.click();
};

const page = (
  id: string,
  name: string,
  render: Scenario['render'],
  play?: Scenario['play'],
): Scenario => ({
  id,
  name,
  width: 'wide',
  height: PAGE_HEIGHT,
  render,
  ...(play ? { play } : {}),
});

export const definitionsScenarios: Scenario[] = [
  page(
    'WF-01',
    'Definitions page with step counts and the first workflow open',
    () => <DefinitionsHarness source={loaded(buildCatalog())} />,
  ),
  page(
    'WF-02',
    'Computer disconnected: connect the computer to create a workflow',
    () => (
      <DefinitionsHarness
        source={loaded(buildCatalog())}
        computers={[localComputer({ status: 'disconnected' })]}
      />
    ),
    async root =>
      focusVisible(
        (await waitFor(() => byText(root, 'button', 'New workflow')))
          ?.parentElement ?? null,
      ),
  ),
  page('WF-03', 'Reading workflows', () => (
    <DefinitionsHarness source={pendingCatalog} />
  )),
  page('WF-04', 'Read error', () => (
    <DefinitionsHarness
      source={failingCatalog(
        'The project folder C:/Users/dev/projects/atlas-web does not exist on Studio Mac.',
      )}
    />
  )),
  page(
    'WF-05',
    'Workflow locations: global and project roots',
    () => <DefinitionsHarness source={loaded(buildCatalog())} />,
    openLocations,
  ),
  page('WF-06', 'List rows with issue counts, one step and many steps', () => (
    <DefinitionsHarness
      source={loaded(buildCatalog({ issues: catalogIssues.slice(0, 2) }))}
    />
  )),
  page('WF-07', 'List row with the Added by assistant badge', () => (
    <DefinitionsHarness
      source={loaded(buildCatalog())}
      highlighted={['quick-fix', 'release']}
    />
  )),
  page(
    'WF-08',
    'List row hover actions Share and Edit',
    () => <DefinitionsHarness source={loaded(buildCatalog())} />,
    async root => {
      await waitForRow(root, '[data-definition="release"]');
      focusVisible(query(root, '[aria-label="Edit release"]'));
    },
  ),
  page('WF-09', 'Empty list: no valid workflows in this folder', () => (
    <DefinitionsHarness
      source={loaded(
        buildCatalog({
          workflows: [],
          steps: [typecheck, unitTests],
          issues: catalogIssues.slice(2),
        }),
      )}
    />
  )),
  page('WF-10a', 'Empty state No workflows yet with New workflow', () => (
    <DefinitionsHarness
      source={loaded(buildCatalog({ workflows: [], steps: [] }))}
    />
  )),
  page(
    'WF-10b',
    'Empty state No workflows yet with New workflow disabled',
    () => (
      <DefinitionsHarness
        source={loaded(buildCatalog({ workflows: [], steps: [] }))}
        disconnectAfterLoad
      />
    ),
  ),
  page(
    'WF-11',
    'Validation issues strip: errors, warnings, long path and line',
    () => (
      <DefinitionsHarness
        source={loaded(buildCatalog({ issues: catalogIssues }))}
      />
    ),
    async root => {
      (
        await waitFor(() => query(root, '[aria-label="Validation issues"]'))
      )?.scrollIntoView({ block: 'end' });
    },
  ),
  page('WF-12', 'Workflow detail by phase groups', () => (
    <DefinitionsHarness
      source={loaded(buildCatalog({ workflows: [standardWorkflow] }))}
    />
  )),
  page(
    'WF-13',
    'Definition step row expanded with body, skill, timeout, retries, fix, needs and scope',
    () => (
      <DefinitionsHarness
        source={loaded(buildCatalog({ workflows: [auditWorkflow] }))}
      />
    ),
    root => clickRow(root, '[data-definition-step="security-review"]'),
  ),
  page('WF-14', 'Step rows without a body are not expandable', () => (
    <DefinitionsHarness
      source={loaded(buildCatalog({ workflows: [auditWorkflow] }))}
    />
  )),
  page(
    'WF-15',
    'Step scope labels, global and project',
    () => (
      <DefinitionsHarness
        source={loaded(
          buildCatalog({
            workflows: [
              standardWorkflow,
              buildWorkflow('release', [typecheck, codeReview, ownerApproval], {
                scope: 'global',
                description: releaseWorkflow.description,
              }),
            ],
          }),
        )}
      />
    ),
    root => clickRow(root, '[data-definition="release"]'),
  ),
  {
    id: 'WF-17',
    name: 'Lazy-load fallbacks for workflows, the graph editor and flows',
    width: 'chat',
    height: 220,
    render: () => (
      <div className="flex flex-col">
        <StatusMessage tone="loading" layout="padded">
          Loading workflows…
        </StatusMessage>
        <StatusMessage tone="loading" layout="padded">
          Loading the graph editor…
        </StatusMessage>
        <StatusMessage tone="loading" layout="padded">
          Loading flows…
        </StatusMessage>
      </div>
    ),
  },
];
