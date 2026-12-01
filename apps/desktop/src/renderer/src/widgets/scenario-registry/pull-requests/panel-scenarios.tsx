import type { PullRequest } from '@nesvo/contracts';
import { GitPullRequest } from 'lucide-react';
import { PanelPlaceholder } from '@/pages/workspace/panel-placeholder';
import { StatusMessage } from '@/shared/ui/status-message';
import { FIXTURE_COMMIT } from '../fixtures/fixture-id';
import { byLabel, focusVisible, settle, waitFor } from '../scenario-play';
import type { ScenarioPlay } from '../scenario';
import { details } from './fixtures';
import {
  PanelFrame,
  PanelHarness,
  type PanelOptionsFactory,
} from './panel-harness';
import {
  activate,
  chooseTab,
  click,
  fail,
  findText,
  menu,
  nothing,
  pending,
  sequence,
} from './play';
import { letter, scenario } from './scenarios';
import { OlderHostSidePanel } from './workspace-panel-harness';

export const panel = (
  number: string,
  name: string,
  options: PanelOptionsFactory = () => ({}),
  play?: ScenarioPlay,
) =>
  scenario(
    number,
    name,
    context => (
      <PanelFrame>
        <PanelHarness context={context} options={options(context)} />
      </PanelFrame>
    ),
    play,
  );

export const tab =
  (name: string): ScenarioPlay =>
  root =>
    chooseTab(root, name.toLowerCase().replaceAll(' ', '-'));
const disabledHint =
  (button: string): ScenarioPlay =>
  async root => {
    const control = await waitFor(() => findText(root, 'button', button));
    const trigger =
      control?.closest('[tabindex="0"]') ?? control?.parentElement;
    focusVisible(trigger ?? null);
    await settle();
  };
const actionHint =
  (label: string): ScenarioPlay =>
  async root => {
    const trigger = await waitFor(() => byLabel(root, label));
    focusVisible(trigger);
    await settle();
  };
const refresh = sequence(
  root => menu(root, 'More pull request actions'),
  () => click(document, 'Refresh', '[role="menuitem"]'),
);
const refetch =
  (error?: string): PanelOptionsFactory =>
  ({ clock }) => {
    let loaded = false;
    return {
      api: {
        readPullRequest: async () => {
          if (loaded) return error ? fail(error) : pending();
          loaded = true;
          return details(clock);
        },
      },
    };
  };
const more: ScenarioPlay = root => menu(root, 'More pull request actions');
const review: ScenarioPlay = root => click(root, 'Review');
const approve = sequence(review, () =>
  click(document, 'Approve', '[aria-label="Submit a review"] [role="radio"]'),
);
const submitApproval = sequence(approve, () =>
  activate(
    document,
    '[aria-label="Submit a review"] button[aria-label="Submit review: Approve"]',
  ),
);

const withAutonomyPrompt =
  (button: string): ScenarioPlay =>
  async root => {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'nesvo');
    Object.defineProperty(window, 'nesvo', {
      configurable: true,
      value: {
        computerAutonomy: async () => ({ verdict: 'ask' }),
      },
    });
    try {
      await click(root, button);
      await settle();
    } finally {
      if (descriptor) Object.defineProperty(window, 'nesvo', descriptor);
    }
    await click(document, button, '[role="dialog"] button');
  };

const copyFailure: ScenarioPlay = async root => {
  const descriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: () => fail('Clipboard unavailable'),
    },
  });
  try {
    await more(root);
    await click(document, 'Copy link', '[role="menuitem"]');
    await settle();
  } finally {
    if (descriptor) Object.defineProperty(navigator, 'clipboard', descriptor);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
};

const hintCases: [string, Partial<PullRequest>][] = [
  ['Ready to merge', { reviewDecision: 'approved' }],
  ['Checks not passing', { mergeStateStatus: 'UNSTABLE' }],
  ['Blocked by branch rules', { mergeStateStatus: 'BLOCKED' }],
  ['Behind the base branch', { mergeStateStatus: 'BEHIND' }],
  ['Merge conflicts', { mergeable: 'conflicting' }],
  ['Draft', { isDraft: true, mergeStateStatus: 'DRAFT' }],
  ['Checks failed', { checks: 'failing' }],
  ['Changes requested', { reviewDecision: 'changes-requested' }],
  ['Checks pending', { checks: 'pending' }],
  ['Review required', { reviewDecision: 'review-required' }],
  [
    'Checking mergeability',
    {
      mergeable: 'unknown',
      mergeStateStatus: 'UNKNOWN',
      reviewDecision: 'none',
    },
  ],
];

const mutate =
  (message?: string): PanelOptionsFactory =>
  () => ({
    linked: 'idle',
    api: message ? { actOnPullRequest: () => fail(message) } : {},
  });

export const workspaceSidePanelScenarios = [
  scenario(
    '43',
    'Side panel requires a host update for agent reviews',
    ({ clock }) => <OlderHostSidePanel clock={clock} />,
    tab('Agent review'),
  ),
  scenario('44', 'Side panel loading placeholder', () => (
    <PanelFrame>
      <PanelPlaceholder
        kind="pull-request"
        icon={GitPullRequest}
        title="Pull request"
        onClose={nothing}
      >
        <StatusMessage tone="loading" layout="padded">
          Loading pull request…
        </StatusMessage>
      </PanelPlaceholder>
    </PanelFrame>
  )),
];

export const panelScenarios = [
  panel('45', 'Open pull request header'),
  panel('46', 'In-session review header', () => ({ layout: 'session' })),
  panel('47a', 'Draft pull request header', () => ({
    pullRequest: { isDraft: true, mergeStateStatus: 'DRAFT' },
  })),
  panel('47b', 'Merged pull request header', () => ({
    pullRequest: { state: 'merged' },
  })),
  panel('47c', 'Closed pull request header', () => ({
    pullRequest: { state: 'closed' },
  })),
  panel(
    '48',
    'Open in Pull requests control',
    () => ({ layout: 'session' }),
    actionHint('Open in Pull requests'),
  ),
  panel(
    '49',
    'Open on GitHub control',
    undefined,
    actionHint('Open on GitHub'),
  ),
  panel('50', 'Panel blocked by an offline computer', () => ({
    blockedReason:
      'Studio Mac is offline. Connect it to work with pull requests.',
  })),
  panel('51', 'Pull request details loading', () => ({
    api: { readPullRequest: pending },
  })),
  panel('52', 'Pull request load error and retry', () => ({
    api: {
      readPullRequest: () =>
        fail('GitHub CLI authentication expired for this account.'),
    },
  })),
  panel('53', 'Refreshing with existing details', refetch(), refresh),
  panel(
    '54',
    'Refresh error with existing details',
    refetch('GitHub CLI could not connect.'),
    refresh,
  ),
  ...hintCases.map(([name, pullRequest], index) =>
    panel(`55${letter(index)}`, `Merge hint: ${name}`, () => ({ pullRequest })),
  ),
  panel('56', 'Linked session checkout action', () => ({ linked: 'idle' })),
  panel(
    '57',
    'Checkout disabled while the session is busy',
    () => ({ linked: 'busy' }),
    disabledHint('Check out'),
  ),
  panel(
    '58',
    'Checkout disabled for a merged pull request',
    () => ({ linked: 'idle', pullRequest: { state: 'merged' } }),
    disabledHint('Check out'),
  ),
  panel(
    '59a',
    'Checkout error',
    mutate('The worktree has uncommitted changes.'),
    withAutonomyPrompt('Check out'),
  ),
  panel(
    '59b',
    'Checkout outcome unknown',
    mutate('Host timed out during checkout.'),
    withAutonomyPrompt('Check out'),
  ),
  panel('60', 'Checkout succeeded', mutate(), withAutonomyPrompt('Check out')),
  panel('61', 'Merge method menu', undefined, root =>
    menu(root, 'Choose merge method'),
  ),
  panel(
    '64',
    'Merge disabled for a draft',
    () => ({ pullRequest: { isDraft: true, mergeStateStatus: 'DRAFT' } }),
    disabledHint('Squash and merge'),
  ),
  panel(
    '65',
    'Merge disabled by conflicts',
    () => ({ pullRequest: { mergeable: 'conflicting' } }),
    disabledHint('Squash and merge'),
  ),
  panel(
    '66',
    'Repository disallows merge from here',
    () => ({ pullRequest: { allowedMergeMethods: [] } }),
    disabledHint('Squash and merge'),
  ),
  panel(
    '67a',
    'Merge error',
    mutate('The branch protection rule requires a passing check.'),
    withAutonomyPrompt('Squash and merge'),
  ),
  panel(
    '67b',
    'Merge outcome unknown',
    mutate('Host timed out during merge.'),
    withAutonomyPrompt('Squash and merge'),
  ),
  panel('68', 'Submit a review popover', undefined, review),
  panel(
    '69',
    'Review decisions and optional approval note',
    undefined,
    approve,
  ),
  panel(
    '71',
    'Review with agent action',
    undefined,
    actionHint('Review with agent'),
  ),
  panel(
    '72',
    'More menu with a linked session',
    () => ({ linked: 'idle' }),
    more,
  ),
  panel('73a', 'Copy link failed', () => ({ linked: 'idle' }), copyFailure),
  panel(
    '73b',
    'Unlinked from the session',
    () => ({ linked: 'idle' }),
    sequence(more, () =>
      click(document, 'Unlink from session', '[role="menuitem"]'),
    ),
  ),
  panel('74a', 'Review submitted feedback', mutate(), submitApproval),
  panel(
    '74b',
    'Review submission error feedback',
    mutate('The head commit changed before the review was submitted.'),
    submitApproval,
  ),
  panel('75a', 'Pull request tabs in the standalone surface'),
  panel('75b', 'Pull request tabs in a session', () => ({ layout: 'session' })),
];

export const staleHeadSha =
  FIXTURE_COMMIT === 'b'.repeat(40) ? 'c'.repeat(40) : 'b'.repeat(40);
