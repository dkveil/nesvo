import type { DesktopApi } from '@nesvo/contracts';
import type { Scenario, ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import {
  buildOnboardingApi,
  claudeReport,
  codexReport,
  failWith,
  localWithout,
  never,
} from '../fixtures/onboarding-api';
import {
  buildReviewerProfile,
  buildTrackedRepository,
} from '../fixtures/onboarding-setup';
import { buildScheduledJob } from '../fixtures/workflow-runs';
import { byLabel, press, settle, waitFor } from '../scenario-play';
import { goToStep, pressInDocument, pressText } from './onboarding-play';
import { OnboardingHarness } from './onboarding-harness';

type RoutineApiOptions = Parameters<typeof buildOnboardingApi>[0];

const routineApi = (
  context: ScenarioContext,
  options: RoutineApiOptions = {},
): DesktopApi =>
  buildOnboardingApi({
    listTrackedRepositories: async () => [
      buildTrackedRepository(context.clock),
    ],
    readCodeReviewSettings: async () => ({
      profiles: [buildReviewerProfile(context.clock)],
      conventions: [],
    }),
    ...options,
  });

const onRoutines = (root: HTMLElement) => goToStep(root, 'routines');

const addRoutine = (title: string) => async (root: HTMLElement) => {
  await onRoutines(root);
  press(await waitFor(() => byLabel(root, `Add ${title}`)));
  await settle();
};

const savedJob = (context: ScenarioContext) =>
  buildScheduledJob({
    clock: context.clock,
    id: fixtureId(9307, 1),
    name: 'Morning summary',
  });

export const routineScenarios: Scenario[] = [
  {
    id: 'OB-26',
    name: 'Routines: nothing added yet',
    width: 'wide',
    render: context => <OnboardingHarness api={routineApi(context)} />,
    play: onRoutines,
  },
  {
    id: 'OB-27',
    name: 'Routines: a routine being added',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={routineApi(context, { scheduledJobs: { save: never } })}
      />
    ),
    play: addRoutine('Morning summary'),
  },
  {
    id: 'OB-28',
    name: 'Routines: routine added, with badge',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={routineApi(context, {
          scheduledJobs: { save: async () => savedJob(context) },
        })}
      />
    ),
    play: addRoutine('Morning summary'),
  },
  {
    id: 'OB-29',
    name: 'Routines: routine error',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={routineApi(context, {
          scheduledJobs: {
            save: failWith('A routine named Morning summary already exists.'),
          },
        })}
      />
    ),
    play: addRoutine('Morning summary'),
  },
  {
    id: 'OB-30',
    name: 'Routines: computer offline, Open Computers',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={routineApi(context, {
          computers: [localComputer({ status: 'disconnected' })],
        })}
      />
    ),
    play: onRoutines,
  },
  {
    id: 'OB-31a',
    name: 'Routines: needs a coding agent, Set up agents',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={routineApi(context, {
          claudeStatus: async () => claudeReport('missing', null),
          codexStatus: async () => codexReport('missing', null),
        })}
      />
    ),
    play: onRoutines,
  },
  {
    id: 'OB-31b',
    name: 'Routines: needs a folder, Choose a default folder',
    width: 'wide',
    render: context => (
      <OnboardingHarness api={routineApi(context, { folder: null })} />
    ),
    play: onRoutines,
  },
  {
    id: 'OB-32',
    name: 'Routines: Track a repository prerequisite',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={routineApi(context, { listTrackedRepositories: async () => [] })}
      />
    ),
    play: async root => {
      await onRoutines(root);
      await pressText(root, 'button', 'Track a repository');
    },
  },
  {
    id: 'OB-33',
    name: 'Routines: Add a reviewer profile prerequisite',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={routineApi(context, {
          readCodeReviewSettings: async () => ({
            profiles: [],
            conventions: [],
          }),
        })}
      />
    ),
    play: async root => {
      await onRoutines(root);
      await pressText(root, 'button', 'Add a reviewer profile');
    },
  },
  {
    id: 'OB-34',
    name: 'Routines: pre-push gates confirm with a folder',
    width: 'wide',
    render: context => <OnboardingHarness api={routineApi(context)} />,
    play: addRoutine('Pre-push gates'),
  },
  {
    id: 'OB-35a',
    name: 'Routines: pre-push gates writing files',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={routineApi(context, { workflows: { listDefinitions: never } })}
      />
    ),
    play: async root => {
      await addRoutine('Pre-push gates')(root);
      await pressInDocument('[role="alertdialog"] button', 'Write files');
    },
  },
  {
    id: 'OB-35b',
    name: 'Routines: pre-push gates without a folder',
    width: 'wide',
    render: context => (
      <OnboardingHarness api={routineApi(context, { folder: null })} />
    ),
    play: addRoutine('Pre-push gates'),
  },
  {
    id: 'OB-36',
    name: 'Routines: workflows unsupported',
    width: 'wide',
    render: context => (
      <OnboardingHarness
        api={routineApi(context, { computers: [localWithout('workflows')] })}
      />
    ),
    play: onRoutines,
  },
];
