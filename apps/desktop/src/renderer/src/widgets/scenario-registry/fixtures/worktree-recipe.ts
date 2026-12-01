import {
  worktreeRecipeRunSchema,
  type WorktreeRecipeRun,
} from '@nesvo/contracts';
import type { FixtureClock } from './fixture-clock';
import { FIXTURE_HASH, fixtureId } from './fixture-id';
import { PROJECT_DIRECTORY } from './sessions';

type RecipeRunOverrides = Partial<
  Pick<WorktreeRecipeRun, 'status' | 'released' | 'error' | 'steps'>
>;

const WORKTREE_DIRECTORY = `${PROJECT_DIRECTORY}-worktrees/login-fixes`;

export const recipeStep = (
  clock: FixtureClock,
  kind: WorktreeRecipeRun['steps'][number]['kind'],
  status: WorktreeRecipeRun['steps'][number]['status'],
  output = '',
) => ({
  kind,
  status,
  startedAt: status === 'pending' ? null : clock.minutesAgo(3),
  completedAt:
    status === 'pending' || status === 'running' ? null : clock.minutesAgo(2),
  exitCode: status === 'completed' ? 0 : status === 'failed' ? 1 : null,
  output,
  truncated: false,
});

export const buildRecipeRun = (
  clock: FixtureClock,
  overrides: RecipeRunOverrides = {},
): WorktreeRecipeRun =>
  worktreeRecipeRunSchema.parse({
    sessionId: fixtureId(9300, 1),
    directory: WORKTREE_DIRECTORY,
    recipe: {
      id: fixtureId(9300, 2),
      name: 'Atlas web setup',
      repository: {
        key: 'github.com/atlas/atlas-web',
        kind: 'remote',
        label: 'atlas/atlas-web',
      },
      sha256: FIXTURE_HASH,
      copy: {
        patterns: ['.env.local', 'certs/**'],
        maxFiles: 200,
        maxBytes: 64 * 1024 * 1024,
      },
      setup: { command: 'bun install --frozen-lockfile', timeoutSeconds: 600 },
      cleanup: { command: 'bun run db:stop', timeoutSeconds: 120 },
      environment: [{ name: 'API_URL', value: 'http://localhost:4100' }],
      resources: {
        ports: 2,
        portNames: ['WEB_PORT', 'API_PORT'],
        portRange: { from: 41000, to: 41999 },
        tag: true,
        tempDirectory: false,
      },
    },
    repositoryScript: null,
    status: 'ready',
    resources: {
      ports: [41020, 41021],
      tag: 'login-fixes',
      tempDirectory: null,
    },
    released: false,
    copied: { copied: 2, skipped: 0, bytes: 4096, incomplete: false },
    steps: [
      recipeStep(clock, 'copy', 'completed'),
      recipeStep(
        clock,
        'setup',
        'completed',
        'bun install v1.4.0\nResolved 812 packages\nDone in 14.2s',
      ),
    ],
    error: null,
    updatedAt: clock.minutesAgo(2),
    ...overrides,
  });
