import type { Scenario } from '../scenario';
import {
  buildOnboardingApi,
  claudeReport,
  codexReport,
  failWith,
  never,
} from '../fixtures/onboarding-api';
import {
  buildImportCatalog,
  buildImportResult,
} from '../fixtures/onboarding-setup';
import { byLabel, press, settle, waitFor } from '../scenario-play';
import { goToStep, pressText } from './onboarding-play';
import { OnboardingHarness } from './onboarding-harness';

const onProviders = (root: HTMLElement) => goToStep(root, 'providers');

const selectImportGroup = async (root: HTMLElement) => {
  await goToStep(root, 'import');
  press(await waitFor(() => byLabel(root, 'Select nesvo')));
  await settle();
  await pressText(root, 'button', 'Import selected');
};

export const welcomeScenarios: Scenario[] = [
  {
    id: 'OB-01',
    name: 'Welcome step',
    width: 'wide',
    render: () => <OnboardingHarness api={buildOnboardingApi()} />,
  },
  {
    id: 'OB-48a',
    name: 'Footer on step 1: no Back, Get started',
    width: 'wide',
    render: () => <OnboardingHarness api={buildOnboardingApi()} />,
    play: async root => {
      await waitFor(() => byLabel(root, 'Guide navigation'));
    },
  },
  {
    id: 'OB-48b',
    name: 'Footer on a later step: Back, Skip this step, Continue',
    width: 'wide',
    render: () => <OnboardingHarness api={buildOnboardingApi()} />,
    play: onProviders,
  },
];

export const providerScenarios: Scenario[] = [
  {
    id: 'OB-02',
    name: 'Providers: one check running',
    width: 'wide',
    render: () => (
      <OnboardingHarness api={buildOnboardingApi({ claudeStatus: never })} />
    ),
    play: onProviders,
  },
  {
    id: 'OB-03',
    name: 'Providers: detected and ready, with and without a version',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          codexStatus: async () => codexReport('ready', null),
        })}
      />
    ),
    play: onProviders,
  },
  {
    id: 'OB-04',
    name: 'Providers: not signed in, with the sign-in command',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          claudeStatus: async () => claudeReport('unauthenticated'),
        })}
      />
    ),
    play: onProviders,
  },
  {
    id: 'OB-05',
    name: 'Providers: update needed, with update and sign-in commands',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          claudeStatus: async () => claudeReport('unsupported', '1.9.0'),
        })}
      />
    ),
    play: onProviders,
  },
  {
    id: 'OB-06',
    name: 'Providers: not installed, with install and sign-in commands',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          codexStatus: async () => codexReport('missing', null),
        })}
      />
    ),
    play: onProviders,
  },
  {
    id: 'OB-07',
    name: 'Providers: could not check',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          claudeStatus: failWith('claude --version exited with code 127.'),
        })}
      />
    ),
    play: onProviders,
  },
  {
    id: 'OB-08',
    name: 'Providers: all ready, help text and Check again',
    width: 'wide',
    render: () => <OnboardingHarness api={buildOnboardingApi()} />,
    play: onProviders,
  },
  {
    id: 'OB-09',
    name: 'Providers: checks running, Check again disabled',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({ claudeStatus: never, codexStatus: never })}
      />
    ),
    play: onProviders,
  },
];

export const importScenarios: Scenario[] = [
  {
    id: 'OB-10',
    name: 'Import: checking for imports',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({ listManagerImport: never })}
      />
    ),
    play: async root => {
      await onProviders(root);
      await pressText(root, 'nav button', 'Continue');
    },
  },
  {
    id: 'OB-11a',
    name: 'Import: nothing imported yet, Skip import',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          listManagerImport: async () => buildImportCatalog(),
        })}
      />
    ),
    play: root => goToStep(root, 'import'),
  },
  {
    id: 'OB-11b',
    name: 'Import: after importing, Continue',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          listManagerImport: async () => buildImportCatalog(),
          adoptManagerImport: async input => buildImportResult(input),
        })}
      />
    ),
    play: async root => {
      await selectImportGroup(root);
      await waitFor(() =>
        [...root.querySelectorAll('nav button')].find(button =>
          button.textContent?.includes('Continue'),
        ),
      );
    },
  },
  {
    id: 'OB-12',
    name: 'Import: selection importing, Back and Skip disabled',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          listManagerImport: async () => buildImportCatalog(),
          adoptManagerImport: never,
        })}
      />
    ),
    play: selectImportGroup,
  },
];

export const computerStepScenarios: Scenario[] = [
  {
    id: 'OB-13',
    name: 'Computers: Connecting to Local',
    width: 'wide',
    render: () => (
      <OnboardingHarness api={buildOnboardingApi({ listComputers: never })} />
    ),
    play: root => goToStep(root, 'computers'),
  },
  {
    id: 'OB-14',
    name: 'Computers: error',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          listComputers: failWith('The local host did not answer in time.'),
        })}
      />
    ),
    play: root => goToStep(root, 'computers'),
  },
  {
    id: 'OB-15',
    name: 'Computers: adding a computer, footer hidden',
    width: 'wide',
    render: () => <OnboardingHarness api={buildOnboardingApi()} />,
    play: async root => {
      await goToStep(root, 'computers');
      await pressText(root, 'button', 'Add a computer');
    },
  },
];
