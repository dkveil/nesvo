import {
  lessonIncidentKindSchema,
  lessonOverviewSchema,
  lessonSchema,
  type Computer,
  type DesktopApi,
  type Lesson,
  type LessonOverview,
} from '@nesvo/contracts';
import { incidentKindLabels } from '@/features/lessons';
import { LessonsSettings } from '@/widgets/lessons-settings';
import type { Scenario, ScenarioContext } from '../scenario';
import { ALL_CAPABILITIES, localComputer } from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { buildProviderStates } from '../fixtures/provider-states';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { SettingsHarness } from './settings-harness';
import {
  chooseOption,
  clickButton,
  openSelect,
  settingsApi,
  waitForText,
} from './settings-play';

const pending = () => new Promise<never>(() => undefined);
const LONG_PAGE = 1500;
const PAST_REVIEW = '2020-01-01';
const FUTURE_REVIEW = '2099-01-01';

type LessonOverrides = Partial<Lesson> & Pick<Lesson, 'key' | 'state'>;

const lesson = (context: ScenarioContext, overrides: LessonOverrides) =>
  lessonSchema.parse({
    id:
      overrides.state === 'proposed'
        ? null
        : `lesson-${1000 + overrides.key.length}`,
    description: 'Applies when a session edits database migrations',
    kind: 'instruction',
    scope: {},
    enforcedBy: 'none',
    review: FUTURE_REVIEW,
    provenance: { source: 'incident', date: '2026-11-20' },
    body: {
      rule: 'Run the migration against a scratch database before committing it.',
      why: 'Two migrations broke staging last month.',
      check: 'The session log shows a scratch migration run.',
    },
    project: null,
    version: 'v1',
    location: null,
    evidence: [],
    metrics: null,
    createdAt: context.clock.daysAgo(14),
    ...overrides,
  });

const lessonsByState = (context: ScenarioContext) => [
  lesson(context, {
    key: 'due',
    state: 'active',
    review: PAST_REVIEW,
    description: 'Applies when a workflow step retries a flaky test',
    evidence: [
      {
        incidentId: fixtureId(3601, 1),
        kind: 'step-retries-exhausted',
        summary: 'Step test-unit ran out of retries.',
        at: context.clock.daysAgo(3),
        sessionId: fixtureId(3602, 1),
        runId: null,
        workflowRunId: null,
      },
    ],
  }),
  lesson(context, {
    key: 'proposed',
    state: 'proposed',
    review: null,
    kind: 'check',
    description: 'Applies when a coordinator plans more than three workers',
  }),
  lesson(context, {
    key: 'active',
    state: 'active',
    project: PROJECT_DIRECTORY,
    scope: { roles: ['worker'], paths: ['db/migrations/**'] },
    enforcedBy: 'ci:migrations',
    metrics: {
      delivered: 42,
      cited: 9,
      lastDelivered: context.clock.hoursAgo(2),
      lastCited: context.clock.daysAgo(1),
    },
  }),
  lesson(context, {
    key: 'retired',
    state: 'retired',
    review: null,
    description: 'Applies when a session pushes to the release branch',
  }),
];

const incidents = (context: ScenarioContext) =>
  lessonIncidentKindSchema.options.map((kind, index) => ({
    id: fixtureId(3603, index + 1),
    kind,
    at: context.clock.hoursAgo(index * 5 + 1),
    summary: `${incidentKindLabels[kind]} in Fix login form validation`,
    details: [],
    quote: null,
    sessionId: fixtureId(3602, index + 1),
    runId: null,
    workflowRunId: null,
    workflowStepId: null,
    workflow: null,
    step: null,
    directory: PROJECT_DIRECTORY,
    proposedAt: index % 3 === 0 ? context.clock.hoursAgo(index * 5) : null,
  }));

const overview = (
  context: ScenarioContext,
  overrides: Partial<LessonOverview> = {},
): LessonOverview =>
  lessonOverviewSchema.parse({
    settings: {
      dailyProposals: true,
      provider: 'Claude Code',
      model: 'haiku',
      costNormUsd: 5,
    },
    proposal: {
      status: 'idle',
      proposalId: fixtureId(3604, 1),
      sessionId: null,
      startedAt: context.clock.hoursAgo(20),
      finishedAt: context.clock.hoursAgo(20),
      proposed: 2,
      dropped: 1,
      error: null,
    },
    nextProposalAt: context.clock.minutesAhead(240),
    lessons: lessonsByState(context),
    issues: [],
    incidents: incidents(context).slice(0, 3),
    pendingIncidents: 3,
    ...overrides,
  });

type LessonsOptions = {
  computer?: Computer;
  read?: DesktopApi['readLessons'];
};

const lessonsPage = (
  context: ScenarioContext,
  { computer = localComputer(), read = pending }: LessonsOptions,
) => {
  const api = settingsApi({
    readLessons: read,
    saveLessonSettings: pending,
    proposeLessons: pending,
    decideLesson: pending,
  });
  return (
    <SettingsHarness label="Lessons" api={api}>
      <LessonsSettings
        computer={computer}
        statuses={buildProviderStates(context.clock)}
        onRefreshProvider={() => undefined}
        api={api}
        onSession={() => undefined}
      />
    </SettingsHarness>
  );
};

const withOverview = (
  context: ScenarioContext,
  overrides: Partial<LessonOverview> = {},
) => lessonsPage(context, { read: async () => overview(context, overrides) });

const afterLoad = () => waitForText('Learning schedule');

const scopeSelect = () => document.querySelector('[aria-label="Scope"]');

export const lessonsScenarios: Scenario[] = [
  {
    id: 'ST-350',
    name: 'Lessons: host too old',
    width: 'chat',
    render: context =>
      lessonsPage(context, {
        computer: localComputer({
          capabilities: ALL_CAPABILITIES.filter(item => item !== 'lessons'),
        }),
      }),
  },
  {
    id: 'ST-351',
    name: 'Lessons: loading',
    width: 'chat',
    render: context => lessonsPage(context, {}),
  },
  {
    id: 'ST-352',
    name: 'Lessons: load error',
    width: 'chat',
    render: context =>
      lessonsPage(context, {
        read: () =>
          Promise.reject(
            new Error('Lessons could not be read from Studio Mac.'),
          ),
      }),
  },
  {
    id: 'ST-353a',
    name: 'Lessons: daily proposals on with a cost norm',
    width: 'chat',
    render: context => withOverview(context),
  },
  {
    id: 'ST-353b',
    name: 'Lessons: daily proposals off without a cost norm',
    width: 'chat',
    render: context =>
      withOverview(context, {
        settings: {
          dailyProposals: false,
          provider: 'Codex',
          model: 'gpt-5.5-mini',
          costNormUsd: null,
        },
        proposal: {
          status: 'idle',
          proposalId: null,
          sessionId: null,
          startedAt: null,
          finishedAt: null,
          proposed: 0,
          dropped: 0,
          error: null,
        },
        pendingIncidents: 0,
      }),
  },
  {
    id: 'ST-354',
    name: 'Lessons: proposal failed',
    width: 'chat',
    render: context =>
      withOverview(context, {
        proposal: {
          status: 'failed',
          proposalId: fixtureId(3604, 2),
          sessionId: null,
          startedAt: context.clock.hoursAgo(3),
          finishedAt: context.clock.hoursAgo(3),
          proposed: 0,
          dropped: 0,
          error:
            'Claude Code reached its usage limit. Nesvo retries after the reset at 18:00.',
        },
      }),
  },
  {
    id: 'ST-355',
    name: 'Lessons: no lessons for the selected scope',
    width: 'chat',
    render: context =>
      withOverview(context, {
        lessons: lessonsByState(context).filter(item => !item.scope.paths),
      }),
    play: async () => {
      await afterLoad();
      await chooseOption(scopeSelect, 'By path');
    },
  },
  {
    id: 'ST-356',
    name: 'Lessons: one row per state',
    width: 'chat',
    height: LONG_PAGE,
    render: context => withOverview(context),
  },
  {
    id: 'ST-357',
    name: 'Lessons: scope filters',
    width: 'chat',
    render: context => withOverview(context),
    play: async () => {
      await afterLoad();
      await openSelect(scopeSelect);
    },
  },
  {
    id: 'ST-358',
    name: 'Lessons: lesson with an undoable change',
    width: 'chat',
    render: context =>
      withOverview(context, {
        lessons: [
          lesson(context, {
            key: 'changed',
            state: 'active',
            location: {
              scope: 'project',
              root: `${PROJECT_DIRECTORY}/.agents/lessons`,
              path: `${PROJECT_DIRECTORY}/.agents/lessons/migrations.md`,
              changeId: fixtureId(3605, 1),
              trusted: true,
            },
          }),
        ],
      }),
  },
  {
    id: 'ST-359',
    name: 'Lessons: lesson files that need attention',
    width: 'chat',
    height: LONG_PAGE,
    render: context =>
      withOverview(context, {
        lessons: [],
        issues: [
          `${PROJECT_DIRECTORY}/.agents/lessons/legacy.md: The front matter is missing a review date.`,
          'The global lessons folder is not readable.',
        ],
      }),
  },
  {
    id: 'ST-360',
    name: 'Lessons: no recent incidents',
    width: 'chat',
    height: LONG_PAGE,
    render: context => withOverview(context, { lessons: [], incidents: [] }),
  },
  {
    id: 'ST-361',
    name: 'Lessons: recent incidents of every kind',
    width: 'chat',
    height: LONG_PAGE,
    render: context =>
      withOverview(context, { lessons: [], incidents: incidents(context) }),
  },
  {
    id: 'ST-362',
    name: 'Lessons: edit lesson dialog',
    width: 'chat',
    overlay: true,
    render: context => withOverview(context),
    play: async () => {
      await afterLoad();
      await clickButton('Edit');
    },
  },
];
