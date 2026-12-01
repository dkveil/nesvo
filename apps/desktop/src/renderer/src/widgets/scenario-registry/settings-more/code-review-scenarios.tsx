import {
  codeReviewSettingsSchema,
  type CodeReviewSettings as Settings,
  type Computer,
  type DesktopApi,
} from '@nesvo/contracts';
import { CodeReviewSettings } from '@/widgets/code-review-settings';
import type { Scenario, ScenarioContext } from '../scenario';
import { ALL_CAPABILITIES, localComputer } from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { buildProviderStates } from '../fixtures/provider-states';
import { press, typeInto, waitFor } from '../scenario-play';
import { SettingsHarness } from './settings-harness';
import {
  clickButton,
  clickLabel,
  settingsApi,
  typeField,
  waitForText,
} from './settings-play';

const pending = () => new Promise<never>(() => undefined);

const reviewSettings = (
  context: ScenarioContext,
  overrides: Partial<Settings> = {},
): Settings =>
  codeReviewSettingsSchema.parse({
    profiles: [
      {
        id: fixtureId(3501, 1),
        revision: 3,
        name: 'Thorough reviewer',
        provider: 'Claude Code',
        model: 'opus',
        effort: null,
        findingTypes: ['comment', 'suggestion', 'question'],
        minimumSeverity: 'minor',
        maxFindings: 20,
        tone: 'neutral',
        language: 'English',
        includeSummary: true,
        createdAt: context.clock.daysAgo(20),
        updatedAt: context.clock.daysAgo(2),
      },
      {
        id: fixtureId(3501, 2),
        revision: 1,
        name: 'Quick nit pass',
        provider: 'Codex',
        model: 'gpt-5.5',
        effort: 'low',
        findingTypes: ['nit', 'suggestion'],
        minimumSeverity: 'info',
        maxFindings: 8,
        tone: 'direct',
        language: 'Polish',
        includeSummary: false,
        createdAt: context.clock.daysAgo(9),
        updatedAt: context.clock.daysAgo(9),
      },
    ],
    conventions: [
      {
        id: fixtureId(3502, 1),
        layer: 'global',
        scope: '',
        text: 'Flag missing error handling around network calls.',
        createdAt: context.clock.daysAgo(30),
        updatedAt: context.clock.daysAgo(30),
      },
      {
        id: fixtureId(3502, 2),
        layer: 'language',
        scope: 'ts',
        text: 'Prefer type aliases over interfaces.\nUse named exports.',
        createdAt: context.clock.daysAgo(12),
        updatedAt: context.clock.daysAgo(12),
      },
      {
        id: fixtureId(3502, 3),
        layer: 'project',
        scope: 'acme/web-app',
        text: 'Every new route needs an integration test.',
        createdAt: context.clock.daysAgo(4),
        updatedAt: context.clock.daysAgo(4),
      },
    ],
    ...overrides,
  });

type ReviewOptions = {
  computer?: Computer;
  read?: DesktopApi['readCodeReviewSettings'];
  save?: (input: unknown) => Promise<Settings>;
};

const failure = (message: string) => () => Promise.reject(new Error(message));

const codeReview = (
  context: ScenarioContext,
  { computer = localComputer(), read = pending, save = pending }: ReviewOptions,
) => {
  const api = settingsApi({
    readCodeReviewSettings: read,
    saveReviewerProfile: save,
    saveReviewConvention: save,
    deleteReviewerProfile: save,
    deleteReviewConvention: save,
  });
  return (
    <SettingsHarness label="Code review" api={api}>
      <CodeReviewSettings
        computer={computer}
        api={api}
        statuses={buildProviderStates(context.clock)}
        onRefreshProvider={() => undefined}
      />
    </SettingsHarness>
  );
};

const loaded = (
  context: ScenarioContext,
  overrides: Partial<Settings> = {},
  save?: ReviewOptions['save'],
) =>
  codeReview(context, {
    read: async () => reviewSettings(context, overrides),
    save,
  });

const afterLoad = async () => {
  await waitForText('Reviewer profiles');
};

const addProfile = async () => {
  await afterLoad();
  await clickButton('Add profile');
};

const addConvention = async () => {
  await afterLoad();
  await clickButton('Add convention');
};

const chooseLayer = (layer: string) => clickButton(layer);

export const codeReviewScenarios: Scenario[] = [
  {
    id: 'ST-302',
    name: 'Code review: computer not connected',
    width: 'chat',
    render: context =>
      codeReview(context, {
        computer: localComputer({ status: 'disconnected' }),
      }),
  },
  {
    id: 'ST-303',
    name: 'Code review: host needs an update',
    width: 'chat',
    render: context =>
      codeReview(context, {
        computer: localComputer({
          capabilities: ALL_CAPABILITIES.filter(
            item => item !== 'pull-request-reviews',
          ),
        }),
      }),
  },
  {
    id: 'ST-304',
    name: 'Code review: load error',
    width: 'chat',
    render: context =>
      codeReview(context, {
        read: failure(
          'Code review settings could not be read from Studio Mac.',
        ),
      }),
  },
  {
    id: 'ST-305',
    name: 'Code review: no reviewer profiles',
    width: 'chat',
    render: context => loaded(context, { profiles: [] }),
  },
  {
    id: 'ST-306',
    name: 'Code review: reviewer profiles for Claude Code and Codex',
    width: 'chat',
    render: context => loaded(context),
  },
  {
    id: 'ST-307',
    name: 'Code review: new reviewer profile form',
    width: 'chat',
    render: context => loaded(context),
    play: addProfile,
  },
  {
    id: 'ST-308',
    name: 'Code review: edit reviewer profile form',
    width: 'chat',
    render: context => loaded(context),
    play: async () => {
      await afterLoad();
      await clickLabel('Edit Thorough reviewer');
    },
  },
  {
    id: 'ST-309',
    name: 'Code review: profile form with no finding types',
    width: 'chat',
    render: context => loaded(context),
    play: async () => {
      await addProfile();
      for (const type of ['comment', 'suggestion', 'question'])
        press(
          await waitFor(() =>
            document.getElementById(`reviewer-profile-type-${type}`),
          ),
        );
    },
  },
  {
    id: 'ST-310',
    name: 'Code review: effort unavailable for the default Codex model',
    width: 'chat',
    render: context =>
      loaded(context, {
        profiles: [
          {
            ...reviewSettings(context).profiles[1]!,
            model: 'default',
            effort: null,
          },
        ],
      }),
    play: async () => {
      await afterLoad();
      await clickLabel('Edit Quick nit pass');
    },
  },
  {
    id: 'ST-311',
    name: 'Code review: profile form error',
    width: 'chat',
    render: context =>
      loaded(
        context,
        {},
        failure('A profile named Security pass already exists.'),
      ),
    play: async () => {
      await addProfile();
      await typeField('#reviewer-profile-name', 'Security pass');
      document
        .querySelector<HTMLFormElement>(
          'form[aria-label="New reviewer profile"]',
        )
        ?.requestSubmit();
    },
  },
  {
    id: 'ST-312',
    name: 'Code review: no conventions',
    width: 'chat',
    render: context => loaded(context, { conventions: [] }),
  },
  {
    id: 'ST-313',
    name: 'Code review: conventions per layer',
    width: 'chat',
    render: context => loaded(context, { profiles: [] }),
  },
  {
    id: 'ST-314',
    name: 'Code review: global convention form',
    width: 'chat',
    render: context => loaded(context, { profiles: [] }),
    play: addConvention,
  },
  {
    id: 'ST-315',
    name: 'Code review: language convention form with hint',
    width: 'chat',
    render: context => loaded(context, { profiles: [] }),
    play: async () => {
      await addConvention();
      await chooseLayer('Language');
      typeInto(
        await waitFor(() => document.getElementById('review-convention-scope')),
        '.tsx',
      );
    },
  },
  {
    id: 'ST-316',
    name: 'Code review: project convention form with hint',
    width: 'chat',
    render: context => loaded(context, { profiles: [] }),
    play: async () => {
      await addConvention();
      await chooseLayer('Project');
    },
  },
  {
    id: 'ST-317',
    name: 'Code review: convention form error',
    width: 'chat',
    render: context =>
      loaded(
        context,
        { profiles: [] },
        failure('This computer already has 50 conventions.'),
      ),
    play: async () => {
      await addConvention();
      await typeField(
        '#review-convention-text',
        'Ask for a migration note when the schema changes.',
      );
      document
        .querySelector<HTMLFormElement>('form[aria-label="New convention"]')
        ?.requestSubmit();
    },
  },
  {
    id: 'ST-318',
    name: 'Code review: delete profile confirmation',
    width: 'chat',
    overlay: true,
    render: context => loaded(context),
    play: async () => {
      await afterLoad();
      await clickLabel('Edit Thorough reviewer');
      await clickButton('Delete profile');
    },
  },
  {
    id: 'ST-319',
    name: 'Code review: delete convention confirmation',
    width: 'chat',
    overlay: true,
    render: context => loaded(context),
    play: async () => {
      await afterLoad();
      await clickLabel('Delete convention');
    },
  },
];
