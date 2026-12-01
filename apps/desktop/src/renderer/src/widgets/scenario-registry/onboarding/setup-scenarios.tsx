import { inboxRulePresets, type DesktopApi } from '@nesvo/contracts';
import type { Scenario, ScenarioContext } from '../scenario';
import {
  buildOnboardingApi,
  emptyInboxRules,
  failWith,
  localWithout,
  never,
} from '../fixtures/onboarding-api';
import {
  buildImportCatalog,
  buildProfileReview,
  buildSetupScan,
} from '../fixtures/onboarding-setup';
import { byLabel, press, queryAll, settle, waitFor } from '../scenario-play';
import { goToStep, pressText, reveal } from './onboarding-play';
import { OnboardingHarness } from './onboarding-harness';

const setupApi = (
  context: ScenarioContext,
  overrides: Partial<DesktopApi> = {},
) =>
  buildOnboardingApi({
    setupDetection: async () => ({
      ok: true,
      scan: buildSetupScan(context.clock),
    }),
    setupProfile: async () => ({ ok: true, review: buildProfileReview() }),
    ...overrides,
  });

const onSetup = (root: HTMLElement) => goToStep(root, 'setup');

const pressExact = async (root: HTMLElement, label: string) => {
  press(
    await waitFor(() =>
      queryAll(root, 'button').find(
        button => button.textContent?.trim() === label,
      ),
    ),
  );
  await settle();
};

const firstPreset = inboxRulePresets[0].label;

const togglePreset = async (root: HTMLElement) => {
  await goToStep(root, 'inbox');
  press(await waitFor(() => byLabel(root, firstPreset)));
  await settle();
};

export const setupScenarios: Scenario[] = [
  {
    id: 'OB-16a',
    name: 'Your setup: checking the profile and scanning',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({ setupDetection: never, setupProfile: never })}
      />
    ),
    play: onSetup,
  },
  {
    id: 'OB-16b',
    name: 'Your setup: profile candidate and scan findings',
    width: 'wide',
    render: context => <OnboardingHarness api={setupApi(context)} />,
    play: onSetup,
  },
  {
    id: 'OB-17',
    name: 'Your setup: import from setup open',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={setupApi(context, {
          listManagerImport: async () => buildImportCatalog(),
        })}
      />
    ),
    play: async root => {
      await onSetup(root);
      await pressText(root, 'button', 'Sessions to import');
      await pressText(root, 'button', 'Open import');
      await reveal(root, '[aria-label="Import selection"]');
    },
  },
  {
    id: 'OB-18a',
    name: 'Your setup: profile review open, Continue becomes outline',
    width: 'wide',
    render: context => <OnboardingHarness api={setupApi(context)} />,
    play: async root => {
      await onSetup(root);
      await pressText(root, 'button', 'Load profile');
    },
  },
  {
    id: 'OB-18b',
    name: 'Your setup: findings choices review open',
    width: 'wide',
    render: context => <OnboardingHarness api={setupApi(context)} />,
    play: async root => {
      await onSetup(root);
      await pressText(root, 'button', 'Review choices');
    },
  },
  {
    id: 'OB-19',
    name: 'Your setup: finding drawer in the setup drawer host',
    width: 'wide',
    render: context => <OnboardingHarness api={setupApi(context)} />,
    play: async root => {
      await onSetup(root);
      await pressExact(root, 'Review');
    },
  },
];

export const autonomyScenarios: Scenario[] = [
  {
    id: 'OB-20',
    name: 'Autonomy step with Restrictions',
    width: 'wide',
    render: () => <OnboardingHarness api={buildOnboardingApi()} />,
    play: async root => {
      await goToStep(root, 'autonomy');
      await pressText(root, 'button', 'Restrictions');
    },
  },
];

export const inboxScenarios: Scenario[] = [
  {
    id: 'OB-21',
    name: 'Inbox step: host needs an update',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          computers: [localWithout('inbox-rules')],
        })}
      />
    ),
    play: root => goToStep(root, 'inbox'),
  },
  {
    id: 'OB-22',
    name: 'Inbox step: error',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          listInboxRules: failWith('Inbox rules could not be read.'),
        })}
      />
    ),
    play: root => goToStep(root, 'inbox'),
  },
  {
    id: 'OB-23',
    name: 'Inbox step: loading',
    width: 'wide',
    render: () => (
      <OnboardingHarness api={buildOnboardingApi({ listInboxRules: never })} />
    ),
    play: root => goToStep(root, 'inbox'),
  },
  {
    id: 'OB-24',
    name: 'Inbox step: presets off and one enabled',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          saveInboxRule: async () => emptyInboxRules,
        })}
      />
    ),
    play: togglePreset,
  },
  {
    id: 'OB-25',
    name: 'Inbox step: preset error',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          saveInboxRule: failWith(
            'The rule file changed on disk. Refresh and try again.',
          ),
        })}
      />
    ),
    play: togglePreset,
  },
];
