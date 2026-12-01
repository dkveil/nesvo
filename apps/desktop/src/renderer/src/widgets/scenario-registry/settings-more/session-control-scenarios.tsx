import {
  coordinatorPolicySchema,
  coordinatorWakeStateSchema,
  workflowLaunchPolicyStateSchema,
  type Computer,
  type DesktopApi,
  type WorkflowLaunchEntry,
  type WorkflowLaunchPolicyState,
} from '@nesvo/contracts';
import { SessionControlSettings } from '@/widgets/session-control-settings';
import { WorkflowLaunchSettings } from '@/widgets/session-control-settings/workflow-launches';
import type { Scenario, ScenarioContext } from '../scenario';
import { ALL_CAPABILITIES, localComputer } from '../fixtures/computers';
import { buildProviderStates } from '../fixtures/provider-states';
import { openMenu, press, typeInto, waitFor } from '../scenario-play';
import { SettingsHarness } from './settings-harness';
import { clickButton, settingsApi, waitForText } from './settings-play';

const pending = () => new Promise<never>(() => undefined);

const policy = coordinatorPolicySchema.parse({
  enabled: true,
  providers: ['Claude Code', 'Codex'],
  models: ['sonnet', 'gpt-5.5'],
  childModes: ['read-only', 'accept-edits', 'supervised'],
  groupSize: 4,
  nested: true,
  worktrees: true,
  browser: false,
  acceptPlans: true,
});

const wakeState = coordinatorWakeStateSchema.parse({
  sessionId: null,
  enabled: true,
  effective: true,
  revision: 2,
  directChildren: 0,
  pending: 0,
  batchId: null,
  reason: null,
  continueRequired: false,
});

const launchState = (
  entries: WorkflowLaunchPolicyState['policy']['entries'],
): WorkflowLaunchPolicyState =>
  workflowLaunchPolicyStateSchema.parse({ policy: { entries }, revision: 3 });

const launchEntries: WorkflowLaunchEntry[] = [
  {
    workflow: 'ship-change',
    folder: '*',
    modes: ['read-only', 'accept-edits'],
  },
  {
    workflow: '*',
    folder: '/Users/sam/projects/atlas-web/*',
    modes: ['supervised', 'auto'],
  },
  {
    workflow: 'nightly-triage',
    folder: '/Users/sam/projects/billing-service',
    modes: ['read-only'],
  },
];

type ControlOptions = {
  computer?: Computer;
  overrides?: Partial<DesktopApi>;
};

const sessionControl = (
  context: ScenarioContext,
  { computer = localComputer(), overrides = {} }: ControlOptions = {},
) => {
  const api = settingsApi({
    readSessionControlPolicy: async () => policy,
    saveSessionControlPolicy: pending,
    readCoordinatorWake: async () => wakeState,
    setCoordinatorWake: pending,
    continueCoordinatorDelivery: pending,
    readWorkflowLaunchPolicy: async () => launchState(launchEntries),
    saveWorkflowLaunchPolicy: pending,
    ...overrides,
  });
  return (
    <SettingsHarness label="Session control" api={api}>
      <SessionControlSettings
        computer={computer}
        statuses={buildProviderStates(context.clock)}
        api={api}
      />
    </SettingsHarness>
  );
};

type LaunchOptions = {
  read?: DesktopApi['readWorkflowLaunchPolicy'];
  save?: DesktopApi['saveWorkflowLaunchPolicy'];
};

const launches = ({ read = pending, save = pending }: LaunchOptions) => {
  const api = settingsApi({
    readWorkflowLaunchPolicy: read,
    saveWorkflowLaunchPolicy: save,
  });
  return (
    <SettingsHarness label="Session control" api={api}>
      <WorkflowLaunchSettings hostId="local" api={api} />
    </SettingsHarness>
  );
};

const listedLaunches = (save?: LaunchOptions['save']) =>
  launches({ read: async () => launchState(launchEntries), save });

const openAddLaunch = async () => {
  await clickButton('Add launch');
  typeInto(
    await waitFor(() => document.getElementById('launch-workflow')),
    'release-notes',
  );
  typeInto(
    await waitFor(() => document.getElementById('launch-folder')),
    '/Users/sam/projects/atlas-web',
  );
};

const checkMode = async (label: string) => {
  const option = await waitFor(() =>
    [...document.querySelectorAll('[role="dialog"] label')].find(
      element => element.textContent?.trim() === label,
    ),
  );
  press(option?.querySelector('button') ?? null);
};

export const sessionControlScenarios: Scenario[] = [
  {
    id: 'ST-320',
    name: 'Session control: host too old',
    width: 'chat',
    render: context =>
      sessionControl(context, {
        computer: localComputer({
          capabilities: ALL_CAPABILITIES.filter(
            item => item !== 'session-control',
          ),
        }),
      }),
  },
  {
    id: 'ST-321',
    name: 'Session control: loading',
    width: 'chat',
    render: context =>
      sessionControl(context, {
        overrides: { readSessionControlPolicy: pending },
      }),
  },
  {
    id: 'ST-322',
    name: 'Session control: load error',
    width: 'chat',
    render: context =>
      sessionControl(context, {
        overrides: {
          readSessionControlPolicy: () =>
            Promise.reject(
              new Error('Session control policy could not be read.'),
            ),
        },
      }),
  },
  {
    id: 'ST-323',
    name: 'Session control: coordination switches',
    width: 'chat',
    render: context => sessionControl(context),
  },
  {
    id: 'ST-324',
    name: 'Session control: child session rules',
    width: 'chat',
    render: context => sessionControl(context),
    play: async () => {
      await waitForText('Child permission modes');
      openMenu(
        await waitFor(() =>
          document.querySelector('[aria-label="Child permission modes"]'),
        ),
      );
    },
  },
  {
    id: 'ST-325',
    name: 'Workflow launches: loading',
    width: 'chat',
    render: () => launches({}),
  },
  {
    id: 'ST-326',
    name: 'Workflow launches: no rules',
    width: 'chat',
    render: () => launches({ read: async () => launchState([]) }),
  },
  {
    id: 'ST-327',
    name: 'Workflow launches: any folder and a folder',
    width: 'chat',
    render: () => listedLaunches(),
  },
  {
    id: 'ST-328',
    name: 'Workflow launches: add launch dialog',
    width: 'chat',
    overlay: true,
    render: () => listedLaunches(),
    play: openAddLaunch,
  },
  {
    id: 'ST-329',
    name: 'Workflow launches: add launch with Full access',
    width: 'chat',
    overlay: true,
    render: () => listedLaunches(),
    play: async () => {
      await openAddLaunch();
      await checkMode('Full access');
    },
  },
  {
    id: 'ST-330a',
    name: 'Workflow launches: load error',
    width: 'chat',
    render: () =>
      launches({
        read: () =>
          Promise.reject(new Error('Workflow launch rules could not be read.')),
      }),
  },
  {
    id: 'ST-330b',
    name: 'Workflow launches: save error in the dialog',
    width: 'chat',
    overlay: true,
    render: () =>
      listedLaunches(() =>
        Promise.reject(
          new Error('Another change saved first. Review the rules again.'),
        ),
      ),
    play: async () => {
      await openAddLaunch();
      await clickButton('Allow launch');
    },
  },
];
