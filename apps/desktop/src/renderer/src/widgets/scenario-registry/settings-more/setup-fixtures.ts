import {
  setupDiagnosticsBatchSchema,
  setupProfileReviewSchema,
  setupScanSchema,
  type SetupDiagnosticsBatch,
  type SetupFinding,
  type SetupProfileReview,
  type SetupScan,
} from '@nesvo/contracts';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { fixtureId } from '../fixtures/fixture-id';

export const LOCAL_INSTANCE_ID = fixtureId(9002, 1);
export const PROFILE_PATH = '/Users/sam/.config/nesvo/profile.yaml';
export const MACHINE_PATH = '/Users/sam/.config/nesvo/profile.studio-mac.yaml';
export const SHARED_PATH = '/Users/sam/dotfiles/nesvo/shared-profile.yaml';

const digest = (character: string) => character.repeat(64);

type ReviewOverrides = Partial<SetupProfileReview>;

export const buildProfileReview = (
  overrides: ReviewOverrides = {},
): SetupProfileReview =>
  setupProfileReviewSchema.parse({
    instanceId: LOCAL_INSTANCE_ID,
    path: PROFILE_PATH,
    revision: digest('a'),
    effectiveRevision: 4,
    status: 'current',
    activePath: PROFILE_PATH,
    files: [],
    declarations: [],
    issues: [],
    routing: {
      desired: null,
      effective: 'inbox',
      managed: false,
      source: null,
      writesTo: null,
    },
    ...overrides,
  });

export const profileFiles = {
  entry: { layer: 'entry', path: PROFILE_PATH, revision: digest('a') },
  machine: { layer: 'machine', path: MACHINE_PATH, revision: digest('b') },
  shared: { layer: 'shared', path: SHARED_PATH, revision: digest('c') },
} as const;

export const managedRouting = {
  desired: 'both',
  effective: 'both',
  managed: true,
  source: PROFILE_PATH,
  writesTo: MACHINE_PATH,
} as const;

export const profileDeclarations = [
  {
    key: 'inbox.defaultRoute',
    source: PROFILE_PATH,
    field: 'inbox.defaultRoute',
    label: 'Default Inbox route',
    revision: digest('a'),
    state: 'ordinary',
  },
  {
    key: 'recipes.web-app',
    source: MACHINE_PATH,
    field: 'recipes[0]',
    label: 'Recipe · web-app',
    revision: digest('b'),
    state: 'pending',
    preview: 'Runs bun install and copies .env.local into new checkouts.',
  },
  {
    key: 'worktrees.builtin',
    source: PROFILE_PATH,
    field: 'worktrees[0]',
    label: 'Worktree · built-in checkouts',
    revision: digest('a'),
    state: 'reviewed',
  },
  {
    key: 'integrations.slack',
    source: SHARED_PATH,
    field: 'integrations[1]',
    label: 'Integration · Slack notifications',
    revision: digest('c'),
    state: 'masked',
  },
] as const;

type FindingOverrides = Partial<SetupFinding> &
  Pick<SetupFinding, 'id' | 'group' | 'label'>;

const finding = (
  clock: FixtureClock,
  overrides: FindingOverrides,
): SetupFinding => ({
  description: 'Found on this computer.',
  source: 'Detected',
  evidence: 'filesystem',
  readiness: 'observed',
  classification: 'observation',
  verifiedAt: clock.minutesAgo(12),
  revision: digest('d'),
  ...overrides,
});

export const setupFindings = (clock: FixtureClock): SetupFinding[] => [
  finding(clock, {
    id: 'providers/claude',
    group: 'Providers',
    label: 'Claude Code 2.4.1',
    evidence: 'cached',
  }),
  finding(clock, {
    id: 'providers/codex',
    group: 'Providers',
    label: 'Codex 0.98.0',
  }),
  finding(clock, {
    id: 'agents/claude-md',
    group: 'Agent configuration',
    label: 'CLAUDE.md in your home folder',
    description: 'Global instructions for Claude Code.',
    readiness: 'partial',
  }),
  finding(clock, {
    id: 'agents/hooks',
    group: 'Agent configuration',
    label: 'Claude Code hooks',
    description: 'Two session hooks run local commands.',
    source: 'Profile',
    classification: 'execution',
    readiness: 'withheld',
    action: 'review',
  }),
  finding(clock, {
    id: 'trust/acme',
    group: 'Repositories and trust',
    label: 'github.com/acme/*',
    description: 'Trusted repository pattern.',
    source: 'Profile',
    classification: 'authority',
    action: 'review',
  }),
  finding(clock, {
    id: 'worktrees/builtin',
    group: 'Worktrees and branches',
    label: 'Built-in worktrees',
    description: 'New checkouts go to ~/.nesvo/worktrees.',
    readiness: 'not-checked',
  }),
  finding(clock, {
    id: 'github/cli',
    group: 'GitHub',
    label: 'GitHub CLI',
    description: 'gh is not signed in on this computer.',
    readiness: 'unavailable',
  }),
  finding(clock, {
    id: 'import/claude',
    group: 'Sessions to import',
    label: '14 Claude Code conversations',
    description: 'Found in ~/.claude/projects.',
    action: 'import',
  }),
];

type ScanOverrides = Partial<SetupScan>;

export const buildSetupScan = (
  clock: FixtureClock,
  overrides: ScanOverrides = {},
): SetupScan =>
  setupScanSchema.parse({
    instanceId: LOCAL_INSTANCE_ID,
    revision: 3,
    scannedAt: clock.minutesAgo(12),
    directory: null,
    completed: true,
    reviewedRevision: 2,
    findings: setupFindings(clock),
    changes: [],
    ...overrides,
  });

export const buildDiagnostics = (
  clock: FixtureClock,
  tools: SetupDiagnosticsBatch['tools'],
): SetupDiagnosticsBatch =>
  setupDiagnosticsBatchSchema.parse({
    digest: digest('e'),
    expiresAt: clock.minutesAhead(5),
    tools,
  });

export const diagnosticTools: SetupDiagnosticsBatch['tools'] = [
  {
    label: 'Claude Code',
    executable: '/Users/sam/.local/bin/claude',
    digest: digest('1'),
    argument: '--version',
  },
  {
    label: 'Codex',
    executable: '/opt/homebrew/bin/codex',
    digest: digest('2'),
    argument: '--version',
  },
];
