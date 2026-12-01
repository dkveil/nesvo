import type {
  ProviderUsageGateInput,
  ProviderUsageGateSettings,
  WorktreeProviderInput,
  WorktreeProviderReply,
} from '@nesvo/contracts';
import type { Scenario } from '../scenario';
import {
  EXTERNAL_PROVIDER_DEFINITION,
  providerInspection,
  reconciliation,
  usageGates,
  worktreeProviders,
} from './gate-fixtures';
import {
  ProvidersPage,
  UsagePage,
  type ProviderAnswer,
  type UsageAnswer,
} from './gate-pages';
import { rejected, resolved } from './settings-api';
import { clickButton, fillField } from './settings-play';

const usageAnswer =
  (
    action: ProviderUsageGateInput['action'],
    reply: () => Promise<ProviderUsageGateSettings>,
  ): UsageAnswer =>
  input =>
    input.action === action ? reply() : undefined;

const providerAnswer =
  (
    action: WorktreeProviderInput['action'],
    reply: () => Promise<WorktreeProviderReply>,
  ): ProviderAnswer =>
  input =>
    input.action === action ? reply() : undefined;

const enterExternalProvider = async () => {
  await clickButton('Add provider');
  await fillField(
    '#worktree-provider-definition',
    EXTERNAL_PROVIDER_DEFINITION,
  );
};

const reviewProvider = async () => {
  await enterExternalProvider();
  await clickButton('Review provider');
};

const checkGitState = async () => {
  await clickButton('History');
  await clickButton('Check Git state');
};

export const gateScenarios: Scenario[] = [
  {
    id: 'ST-177',
    name: 'Usage gates, unavailable',
    render: context => <UsagePage context={context} ready={false} />,
  },
  {
    id: 'ST-178',
    name: 'Usage gates, loading',
    render: context => <UsagePage context={context} data={null} />,
  },
  {
    id: 'ST-179',
    name: 'Usage gates, load error',
    render: context => (
      <UsagePage
        context={context}
        answer={usageAnswer('read', rejected('Usage rules could not be read.'))}
      />
    ),
  },
  {
    id: 'ST-180',
    name: 'Usage gates, no rules',
    render: context => (
      <UsagePage
        context={context}
        data={usageGates(context, { policies: false })}
      />
    ),
  },
  {
    id: 'ST-181',
    name: 'Usage gate rules list',
    render: context => <UsagePage context={context} />,
  },
  {
    id: 'ST-182',
    name: 'Profile rules with release or edit actions',
    render: context => (
      <UsagePage
        context={context}
        data={usageGates(context, { profilePolicies: true })}
      />
    ),
  },
  {
    id: 'ST-183',
    name: 'Active holds, including one ready for retry',
    render: context => (
      <UsagePage
        context={context}
        data={usageGates(context, { holds: true })}
      />
    ),
  },
  {
    id: 'ST-184',
    name: 'Add usage rule dialog, all fields',
    render: context => <UsagePage context={context} />,
    play: () => clickButton('Add usage rule'),
  },
  {
    id: 'ST-185',
    name: 'Add usage rule error',
    render: context => (
      <UsagePage
        context={context}
        answer={usageAnswer(
          'save',
          rejected('A rule for Claude Code · Default account already exists.'),
        )}
      />
    ),
    play: async () => {
      await clickButton('Add usage rule');
      await clickButton('Save rule');
    },
  },
  {
    id: 'ST-186',
    name: 'Release profile rule confirm',
    render: context => (
      <UsagePage
        context={context}
        data={usageGates(context, { profilePolicies: true })}
      />
    ),
    play: () => clickButton('Release rule'),
  },
  {
    id: 'ST-187',
    name: 'Usage gate history, entries',
    render: context => <UsagePage context={context} />,
    play: () => clickButton('History'),
  },
  {
    id: 'ST-188',
    name: 'Usage gate history, empty',
    render: context => (
      <UsagePage
        context={context}
        data={usageGates(context, { history: false })}
      />
    ),
    play: () => clickButton('History'),
  },
  {
    id: 'ST-189',
    name: 'Worktree providers, unavailable',
    render: context => <ProvidersPage context={context} ready={false} />,
  },
  {
    id: 'ST-190',
    name: 'Worktree providers, loading',
    render: context => <ProvidersPage context={context} listing={null} />,
  },
  {
    id: 'ST-191',
    name: 'Worktree providers, load error',
    render: context => (
      <ProvidersPage
        context={context}
        answer={providerAnswer(
          'read',
          rejected('Worktree providers could not be read.'),
        )}
      />
    ),
  },
  {
    id: 'ST-192',
    name: 'Worktree providers, built-in Git only',
    render: context => (
      <ProvidersPage
        context={context}
        listing={worktreeProviders(context, { providers: false })}
      />
    ),
  },
  {
    id: 'ST-193',
    name: 'Worktree providers, list',
    render: context => <ProvidersPage context={context} />,
  },
  {
    id: 'ST-194',
    name: 'Add provider dialog, definition input',
    render: context => <ProvidersPage context={context} />,
    play: enterExternalProvider,
  },
  {
    id: 'ST-195',
    name: 'Review provider step',
    render: context => (
      <ProvidersPage
        context={context}
        answer={providerAnswer('inspect', resolved(providerInspection()))}
      />
    ),
    play: reviewProvider,
  },
  {
    id: 'ST-196',
    name: 'Provider dialog error',
    render: context => (
      <ProvidersPage
        context={context}
        answer={providerAnswer(
          'inspect',
          rejected('/usr/local/bin/sparse-worktree is not executable.'),
        )}
      />
    ),
    play: reviewProvider,
  },
  {
    id: 'ST-197',
    name: 'Provider history, entries with evidence and checkout',
    render: context => (
      <ProvidersPage
        context={context}
        answer={providerAnswer('reconcile', resolved(reconciliation()))}
      />
    ),
    play: checkGitState,
  },
  {
    id: 'ST-198',
    name: 'Provider history error',
    render: context => (
      <ProvidersPage
        context={context}
        answer={providerAnswer(
          'reconcile',
          rejected('Git could not read /Users/dev/worktrees/atlas.'),
        )}
      />
    ),
    play: checkGitState,
  },
  {
    id: 'ST-199',
    name: 'Provider history, empty',
    render: context => (
      <ProvidersPage
        context={context}
        listing={worktreeProviders(context, { history: false })}
      />
    ),
    play: () => clickButton('History'),
  },
  {
    id: 'ST-200',
    name: 'Revoke provider confirm',
    render: context => <ProvidersPage context={context} />,
    play: () => clickButton('Revoke'),
  },
];
