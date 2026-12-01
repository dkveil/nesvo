import type { DesktopApi } from '@nesvo/contracts';
import type { Scenario, ScenarioContext } from '../scenario';
import {
  buildOnboardingApi,
  claudeReport,
  codexReport,
  never,
} from '../fixtures/onboarding-api';
import {
  buildLocalApproval,
  buildProfileJobs,
  buildProfileReview,
  buildProfileWatchers,
  buildSetupScan,
} from '../fixtures/onboarding-setup';
import { goToStep, pressText } from './onboarding-play';
import { OnboardingHarness } from './onboarding-harness';

type FinishApiOptions = Parameters<typeof buildOnboardingApi>[0];

const onFinish = (root: HTMLElement) => goToStep(root, 'finish');

const approvalsApi = (context: ScenarioContext): DesktopApi =>
  buildOnboardingApi({
    configuration: {
      history: async () => ({
        ok: true,
        kind: 'history',
        page: {
          changes: [
            buildLocalApproval(
              context.clock,
              1,
              'User instructions in CLAUDE.md',
            ),
            buildLocalApproval(context.clock, 2, 'MCP server github'),
          ],
          next: null,
        },
      }),
    },
  });

const reviewedSetupApi = (
  context: ScenarioContext,
  acknowledge: DesktopApi['setupDetection'],
  options: FinishApiOptions = {},
) =>
  buildOnboardingApi({
    setupProfile: async () => ({ ok: true, review: buildProfileReview() }),
    setupDetection: async (input, hostId) =>
      input.action === 'scan'
        ? { ok: true, scan: buildSetupScan(context.clock) }
        : acknowledge(input, hostId),
    ...options,
  });

const finishAfterReview = async (root: HTMLElement) => {
  await goToStep(root, 'setup');
  await pressText(root, 'button', 'Mark reviewed');
  await onFinish(root);
  await pressText(root, 'nav button', 'Open workspace');
};

export const finishScenarios: Scenario[] = [
  {
    id: 'OB-37a',
    name: 'Finish summary: agents detected, computers and folder',
    width: 'wide',
    render: () => <OnboardingHarness api={buildOnboardingApi()} />,
    play: onFinish,
  },
  {
    id: 'OB-37b',
    name: 'Finish summary: no agents detected, isolated folder',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({
          folder: null,
          claudeStatus: async () => claudeReport('missing', null),
          codexStatus: async () => codexReport('missing', null),
        })}
      />
    ),
    play: onFinish,
  },
  {
    id: 'OB-37c',
    name: 'Finish summary: agents still checking',
    width: 'wide',
    render: () => (
      <OnboardingHarness
        api={buildOnboardingApi({ claudeStatus: never, codexStatus: never })}
      />
    ),
    play: onFinish,
  },
  {
    id: 'OB-38',
    name: 'Finish: local approvals to review',
    width: 'wide',
    render: context => <OnboardingHarness api={approvalsApi(context)} />,
    play: onFinish,
  },
  {
    id: 'OB-39',
    name: 'Finish: local approvals side panel',
    width: 'wide',
    render: context => <OnboardingHarness api={approvalsApi(context)} />,
    play: async root => {
      await onFinish(root);
      await pressText(root, 'button', 'Review');
    },
  },
  {
    id: 'OB-40',
    name: 'Finish: setup save error with Review setup again',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={reviewedSetupApi(context, async () => ({
          ok: false,
          code: 'conflict',
          message:
            'The setup changed after your review. Open Your setup to refresh it.',
          issues: [],
        }))}
      />
    ),
    play: finishAfterReview,
  },
  {
    id: 'OB-41',
    name: 'Finish: activation lists for jobs and watchers',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={buildOnboardingApi({
          scheduledJobs: { list: async () => buildProfileJobs(context.clock) },
          sessionMessageWatchers: async () => buildProfileWatchers(),
        })}
      />
    ),
    play: onFinish,
  },
  {
    id: 'OB-42',
    name: 'Finish: buttons disabled while finishing',
    width: 'wide',
    render: context => (
      <OnboardingHarness api={reviewedSetupApi(context, never)} />
    ),
    play: finishAfterReview,
  },
];
