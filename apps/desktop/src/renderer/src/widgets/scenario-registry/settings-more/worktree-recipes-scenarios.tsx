import {
  branchLeaseSchema,
  worktreeRecipeMatchSchema,
  worktreeRecipeSchema,
  type BranchLease,
  type Computer,
  type DesktopApi,
  type WorktreeRecipe,
  type WorktreeRecipeRun,
} from '@nesvo/contracts';
import { WorktreeRecipesSettings } from '@/widgets/worktree-recipes-settings';
import type { Scenario, ScenarioContext } from '../scenario';
import {
  ALL_CAPABILITIES,
  localComputer,
  sshComputer,
} from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { buildRecipeRun, recipeStep } from '../fixtures/worktree-recipe';
import { typeInto, waitFor } from '../scenario-play';
import { SettingsHarness } from './settings-harness';
import {
  clickButton,
  clickLabel,
  revealText,
  settingsApi,
  waitForText,
} from './settings-play';

const pending = () => new Promise<never>(() => undefined);

const recipe = (
  context: ScenarioContext,
  overrides: Partial<WorktreeRecipe> = {},
): WorktreeRecipe =>
  worktreeRecipeSchema.parse({
    ...buildRecipeRun(context.clock).recipe,
    sourceDirectory: PROJECT_DIRECTORY,
    approved: true,
    updatedAt: context.clock.daysAgo(3),
    ...overrides,
  });

const recipes = (context: ScenarioContext) => [
  recipe(context),
  recipe(context, {
    id: fixtureId(3801, 2),
    name: 'Billing service fixtures',
    repository: {
      key: 'github.com/atlas/billing-service',
      kind: 'remote',
      label: 'atlas/billing-service',
    },
    approved: false,
    setup: { command: 'bun run fixtures:seed', timeoutSeconds: 120 },
    environment: [],
  }),
];

const leases = (): BranchLease[] =>
  [
    {
      repository: 'github.com/atlas/atlas-web',
      branch: 'refs/heads/feature/login-fixes',
      token: fixtureId(3802, 1),
      owner: {
        kind: 'session',
        id: fixtureId(3802, 9),
        label: 'Fix login form validation',
      },
    },
    {
      repository: 'github.com/atlas/atlas-web',
      branch: 'refs/heads/release/2026-12',
      token: fixtureId(3802, 2),
      owner: { kind: 'manual', id: 'manual', label: 'You' },
    },
    {
      repository: 'github.com/atlas/billing-service',
      branch: 'refs/heads/nightly/triage',
      token: fixtureId(3802, 3),
      owner: {
        kind: 'automation',
        id: 'nightly-triage',
        label: 'Nightly triage',
      },
    },
  ].map(lease => branchLeaseSchema.parse(lease));

type RecipesOptions = {
  computer?: Computer;
  overrides?: Partial<DesktopApi>;
};

const recipesPage = (
  context: ScenarioContext,
  { computer = localComputer(), overrides = {} }: RecipesOptions = {},
) => {
  const api = settingsApi({
    listWorktreeRecipes: async () => recipes(context),
    saveWorktreeRecipe: pending,
    deleteWorktreeRecipe: pending,
    matchWorktreeRecipe: pending,
    startWorktreeRecipeTrial: pending,
    readWorktreeRecipeTrial: pending,
    stopWorktreeRecipeTrial: pending,
    chooseDirectory: pending,
    branchLeases: async () => leases(),
    ...overrides,
  });
  return (
    <SettingsHarness label="Worktrees" api={api}>
      <WorktreeRecipesSettings computer={computer} api={api} />
    </SettingsHarness>
  );
};

const afterLoad = () => waitForText('Atlas web setup');

const trial = (
  context: ScenarioContext,
  run: WorktreeRecipeRun | 'pending',
  overrides: Partial<WorktreeRecipe> = {},
) =>
  recipesPage(context, {
    overrides: {
      listWorktreeRecipes: async () => [recipe(context, overrides)],
      startWorktreeRecipeTrial: () =>
        run === 'pending' ? pending() : Promise.resolve(run),
    },
  });

const openTrial = async () => {
  await afterLoad();
  await clickLabel('Test Atlas web setup');
};

const runWith = (
  context: ScenarioContext,
  overrides: Parameters<typeof buildRecipeRun>[1],
) => buildRecipeRun(context.clock, overrides);

const submitEditor = async () => {
  await waitForText('worktree recipe');
  document
    .querySelector<HTMLFormElement>('[role="dialog"] form')
    ?.requestSubmit();
};

const openReserve = async () => {
  await waitForText('Branch leases');
  await clickButton('Reserve branch');
  typeInto(
    await waitFor(() => document.getElementById('lease-directory')),
    PROJECT_DIRECTORY,
  );
  typeInto(
    await waitFor(() => document.getElementById('lease-branch')),
    'feature/billing-export',
  );
};

export const worktreeRecipesScenarios: Scenario[] = [
  {
    id: 'ST-374',
    name: 'Worktree recipes: host too old',
    width: 'chat',
    render: context =>
      recipesPage(context, {
        computer: localComputer({
          capabilities: ALL_CAPABILITIES.filter(
            item => item !== 'worktree-recipes',
          ),
        }),
      }),
  },
  {
    id: 'ST-375',
    name: 'Worktree recipes: loading',
    width: 'chat',
    render: context =>
      recipesPage(context, { overrides: { listWorktreeRecipes: pending } }),
  },
  {
    id: 'ST-376',
    name: 'Worktree recipes: none',
    width: 'chat',
    render: context =>
      recipesPage(context, {
        overrides: {
          listWorktreeRecipes: async () => [],
          branchLeases: async () => [],
        },
      }),
  },
  {
    id: 'ST-377',
    name: 'Worktree recipes: approved and not approved recipes',
    width: 'chat',
    render: context => recipesPage(context),
  },
  {
    id: 'ST-378',
    name: 'Worktree recipes: load error',
    width: 'chat',
    render: context =>
      recipesPage(context, {
        overrides: {
          listWorktreeRecipes: () =>
            Promise.reject(new Error('Worktree recipes could not be read.')),
        },
      }),
  },
  {
    id: 'ST-379',
    name: 'Recipe editor: new recipe with the local folder chooser',
    width: 'chat',
    overlay: true,
    render: context => recipesPage(context),
    play: async () => {
      await afterLoad();
      await clickButton('New recipe');
    },
  },
  {
    id: 'ST-380',
    name: 'Recipe editor: edit recipe on a remote computer',
    width: 'chat',
    overlay: true,
    render: context =>
      recipesPage(context, {
        computer: sshComputer(),
        overrides: {
          listWorktreeRecipes: async () => [
            recipe(context, {
              sourceDirectory: '/home/nesvo/projects/atlas-web',
            }),
          ],
        },
      }),
    play: async () => {
      await afterLoad();
      await clickLabel('Edit Atlas web setup');
    },
  },
  {
    id: 'ST-381',
    name: 'Recipe editor: repository match preview',
    width: 'chat',
    overlay: true,
    render: context =>
      recipesPage(context, {
        computer: sshComputer(),
        overrides: {
          matchWorktreeRecipe: async input =>
            worktreeRecipeMatchSchema.parse({
              repository: {
                key: 'github.com/atlas/atlas-web',
                kind: 'remote',
                label: 'atlas/atlas-web',
              },
              directory: input.directory,
              recipe: recipe(context),
              repositoryScript: null,
              repositoryIncludes: false,
            }),
        },
      }),
    play: async () => {
      await afterLoad();
      await clickButton('New recipe');
      typeInto(
        await waitFor(() => document.getElementById('recipe-directory')),
        '/home/nesvo/projects/atlas-web-2',
      );
    },
  },
  {
    id: 'ST-382a',
    name: 'Recipe editor: field errors',
    width: 'chat',
    overlay: true,
    render: context => recipesPage(context, { computer: sshComputer() }),
    play: async () => {
      await afterLoad();
      await clickButton('New recipe');
      await submitEditor();
      await revealText('Correct the highlighted fields.');
    },
  },
  {
    id: 'ST-382b',
    name: 'Recipe editor: save failure',
    width: 'chat',
    overlay: true,
    render: context =>
      recipesPage(context, {
        computer: sshComputer(),
        overrides: {
          listWorktreeRecipes: async () => [
            recipe(context, {
              sourceDirectory: '/home/nesvo/projects/atlas-web',
            }),
          ],
          saveWorktreeRecipe: () =>
            Promise.reject(
              new Error('The checkout folder is not a Git repository.'),
            ),
        },
      }),
    play: async () => {
      await afterLoad();
      await clickLabel('Edit Atlas web setup');
      await submitEditor();
      await revealText('not a Git repository');
    },
  },
  {
    id: 'ST-383a',
    name: 'Recipe trial: creating the test worktree',
    width: 'chat',
    overlay: true,
    render: context => trial(context, 'pending'),
    play: openTrial,
  },
  {
    id: 'ST-383b',
    name: 'Recipe trial: running',
    width: 'chat',
    overlay: true,
    render: context =>
      trial(
        context,
        runWith(context, {
          status: 'running',
          steps: [
            recipeStep(context.clock, 'copy', 'completed'),
            recipeStep(
              context.clock,
              'setup',
              'running',
              'bun install v1.4.0\nResolving dependencies',
            ),
          ],
        }),
      ),
    play: openTrial,
  },
  {
    id: 'ST-383c',
    name: 'Recipe trial: cleaning up',
    width: 'chat',
    overlay: true,
    render: context => trial(context, runWith(context, {})),
    play: openTrial,
  },
  {
    id: 'ST-384',
    name: 'Recipe trial: succeeded',
    width: 'chat',
    overlay: true,
    render: context =>
      trial(
        context,
        runWith(context, {
          released: true,
          steps: [
            recipeStep(context.clock, 'copy', 'completed'),
            recipeStep(context.clock, 'setup', 'completed', 'Done in 14.2s'),
            recipeStep(context.clock, 'cleanup', 'completed'),
          ],
        }),
      ),
    play: openTrial,
  },
  {
    id: 'ST-385',
    name: 'Recipe trial: failed',
    width: 'chat',
    overlay: true,
    render: context =>
      trial(
        context,
        runWith(context, {
          status: 'failed',
          released: true,
          error: null,
          steps: [
            recipeStep(context.clock, 'copy', 'completed'),
            recipeStep(
              context.clock,
              'setup',
              'failed',
              'error: lockfile had changes, but lockfile is frozen',
            ),
            recipeStep(context.clock, 'cleanup', 'completed'),
          ],
        }),
      ),
    play: openTrial,
  },
  {
    id: 'ST-386',
    name: 'Recipe trial: stopped',
    width: 'chat',
    overlay: true,
    render: context =>
      trial(
        context,
        runWith(context, {
          status: 'stopped',
          released: true,
          steps: [
            recipeStep(context.clock, 'copy', 'completed'),
            recipeStep(context.clock, 'setup', 'stopped', 'Resolving…'),
          ],
        }),
      ),
    play: openTrial,
  },
  {
    id: 'ST-387',
    name: 'Recipe trial: no checkout saved',
    width: 'chat',
    overlay: true,
    render: context => trial(context, 'pending', { sourceDirectory: null }),
    play: openTrial,
  },
  {
    id: 'ST-388',
    name: 'Worktree recipes: delete recipe confirmation',
    width: 'chat',
    overlay: true,
    render: context => recipesPage(context),
    play: async () => {
      await afterLoad();
      await clickLabel('Delete Atlas web setup');
    },
  },
  {
    id: 'ST-389',
    name: 'Branch leases: none',
    width: 'chat',
    render: context =>
      recipesPage(context, { overrides: { branchLeases: async () => [] } }),
  },
  {
    id: 'ST-390',
    name: 'Branch leases: manual lease and other owners',
    width: 'chat',
    render: context => recipesPage(context),
  },
  {
    id: 'ST-391',
    name: 'Branch leases: reserve a branch dialog',
    width: 'chat',
    overlay: true,
    render: context => recipesPage(context),
    play: openReserve,
  },
  {
    id: 'ST-392',
    name: 'Branch leases: take over a branch confirmation',
    width: 'chat',
    overlay: true,
    render: context => recipesPage(context),
    play: async () => {
      await waitForText('feature/login-fixes');
      await clickButton('Take over');
    },
  },
  {
    id: 'ST-393',
    name: 'Branch leases: reserve error',
    width: 'chat',
    overlay: true,
    render: context =>
      recipesPage(context, {
        overrides: {
          branchLeases: async input => {
            if (input.action === 'list') return leases();
            throw new Error(
              'feature/billing-export is already reserved by Nightly triage.',
            );
          },
        },
      }),
    play: async () => {
      await openReserve();
      await clickButton('Reserve');
    },
  },
];
