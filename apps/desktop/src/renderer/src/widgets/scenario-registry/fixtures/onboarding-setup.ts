import {
  configurationChangeSchema,
  desktopScheduledJobSchema,
  managerImportCatalogSchema,
  managerImportResultSchema,
  reviewerProfileSchema,
  reviewFindingTypeSchema,
  reviewSeveritySchema,
  sessionMessageWatcherReplySchema,
  setupProfileReviewSchema,
  setupScanSchema,
  trackedRepositorySchema,
  type AdoptManagerImportInput,
  type ConfigurationChange,
  type DesktopScheduledJob,
  type ManagerImportCatalog,
  type ManagerImportResult,
  type ReviewerProfile,
  type SessionMessageWatcherReply,
  type SetupFinding,
  type SetupProfileReview,
  type SetupScan,
  type TrackedRepository,
} from '@nesvo/contracts';
import type { FixtureClock } from './fixture-clock';
import { FIXTURE_HASH, fixtureId } from './fixture-id';
import { localComputer } from './computers';
import { ONBOARDING_FOLDER } from './onboarding-api';
import { buildScheduledJob } from './workflow-runs';

const LOCAL_INSTANCE = localComputer().instanceId;
const SECOND_HASH = 'b'.repeat(64);
const THIRD_HASH = 'c'.repeat(64);

type FindingSeed = Pick<SetupFinding, 'id' | 'group' | 'label'> &
  Partial<SetupFinding>;

const finding = (clock: FixtureClock, seed: FindingSeed): SetupFinding => ({
  description: 'Found on this computer.',
  source: 'Detected',
  evidence: 'filesystem',
  readiness: 'observed',
  classification: 'observation',
  verifiedAt: clock.minutesAgo(2),
  revision: FIXTURE_HASH,
  ...seed,
});

export const buildSetupScan = (
  clock: FixtureClock,
  overrides: Partial<SetupScan> = {},
): SetupScan =>
  setupScanSchema.parse({
    instanceId: LOCAL_INSTANCE,
    revision: 1,
    scannedAt: clock.minutesAgo(2),
    directory: null,
    completed: false,
    reviewedRevision: null,
    changes: [],
    findings: [
      finding(clock, {
        id: 'provider/claude-code',
        group: 'Providers',
        label: 'Claude Code',
        description: 'Version 2.4.1',
        evidence: 'cached',
      }),
      finding(clock, {
        id: 'provider/codex',
        group: 'Providers',
        label: 'Codex',
        description: 'Executable found in PATH',
      }),
      finding(clock, {
        id: 'agent/claude-md',
        group: 'Agent configuration',
        label: 'User instructions in CLAUDE.md',
        description: 'Instruction file with 42 lines.',
        readiness: 'withheld',
        classification: 'ordinary',
        action: 'review',
        revision: SECOND_HASH,
      }),
      finding(clock, {
        id: 'agent/mcp-github',
        group: 'Agent configuration',
        label: 'MCP server github',
        description: 'Declared in the Claude Code user settings.',
        readiness: 'withheld',
        classification: 'execution',
        action: 'review',
        revision: THIRD_HASH,
      }),
      finding(clock, {
        id: 'repository/nesvo',
        group: 'Repositories and trust',
        label: 'nesvo-app/nesvo',
        description: `Checkout in ${ONBOARDING_FOLDER}/nesvo`,
      }),
      finding(clock, {
        id: 'import/t3-code',
        group: 'Sessions to import',
        label: 'T3 Code',
        description: '3 projects and 12 sessions',
        action: 'import',
      }),
    ],
    ...overrides,
  });

export const buildProfileReview = (
  overrides: Partial<SetupProfileReview> = {},
): SetupProfileReview =>
  setupProfileReviewSchema.parse({
    instanceId: LOCAL_INSTANCE,
    path: 'C:/Users/dev/.nesvo/profile.yaml',
    revision: FIXTURE_HASH,
    effectiveRevision: 1,
    status: 'candidate',
    activePath: null,
    files: [
      {
        layer: 'entry',
        path: 'C:/Users/dev/.nesvo/profile.yaml',
        revision: FIXTURE_HASH,
      },
    ],
    declarations: [],
    changes: [
      {
        key: 'inbox.defaultRoute',
        label: 'Default Inbox route',
        before: 'Inbox',
        after: 'Parent session',
        effect: 'update',
      },
      {
        key: 'worktrees.default',
        label: 'Default worktree',
        before: null,
        after: 'Isolated worktree per session',
        effect: 'add',
      },
    ],
    issues: [],
    routing: {
      desired: 'parent',
      effective: 'inbox',
      managed: true,
      source: 'C:/Users/dev/.nesvo/profile.yaml',
      writesTo: 'C:/Users/dev/.nesvo/profile.yaml',
    },
    ...overrides,
  });

export const buildLocalApproval = (
  clock: FixtureClock,
  index: number,
  label: string,
): ConfigurationChange =>
  configurationChangeSchema.parse({
    id: fixtureId(9301, index),
    revision: 1,
    target: { area: 'setup-review', id: `agent/${index}` },
    label,
    operation: 'create',
    baseVersion: { type: 'absent' },
    resultingVersion: null,
    source: { kind: 'system', source: 'setup-profile' },
    status: 'pending',
    classification: 'review',
    diff: { text: `+ ${label}`, truncated: false },
    createdAt: clock.minutesAgo(10 + index),
    updatedAt: clock.minutesAgo(5 + index),
    decidedBy: null,
  });

export const buildImportCatalog = (): ManagerImportCatalog =>
  managerImportCatalogSchema.parse({
    status: 'ready',
    message: null,
    roots: [],
    groupCount: 1,
    sessionCount: 3,
    profileCount: 0,
    rows: [
      {
        kind: 'group',
        key: 'd'.repeat(64),
        revision: FIXTURE_HASH,
        title: 'nesvo',
        parent: null,
        archivedAt: null,
        profile: null,
      },
      ...[
        'Fix the login redirect',
        'Review the API contract',
        'Draft notes',
      ].map((title, index) => ({
        kind: 'session',
        key: String(index + 1).repeat(64),
        revision: FIXTURE_HASH,
        title,
        parent: 'd'.repeat(64),
        provider: index === 1 ? 'Codex' : 'Claude Code',
        archivedAt: null,
        profile: null,
        disposition: 'ready',
        reason: null,
      })),
    ],
    nextOffset: null,
    scanId: fixtureId(9302, 1),
  });

export const buildProfileJobs = (clock: FixtureClock): DesktopScheduledJob[] =>
  [
    { name: 'Morning summary', ownership: 'managed', active: true },
    { name: 'Nightly dependency check', ownership: 'managed', active: false },
    { name: 'Release notes draft', ownership: 'withheld', active: false },
  ].map(({ name, ownership, active }, index) =>
    desktopScheduledJobSchema.parse({
      ...buildScheduledJob({ clock, id: fixtureId(9303, index + 1), name }),
      active,
      profileOwnership: ownership,
    }),
  );

export const buildProfileWatchers = (): SessionMessageWatcherReply =>
  sessionMessageWatcherReplySchema.parse({
    action: 'read',
    history: [],
    watchers: [
      { name: 'ci-failures', state: 'running', detail: null },
      { name: 'support-inbox', state: 'idle', detail: null },
      {
        name: 'deploy-events',
        state: 'held',
        detail: 'Held after 3 failed restarts.',
      },
    ].map(({ name, state, detail }, index) => ({
      id: fixtureId(9304, index + 1),
      name,
      source: name,
      defaultSessionId: null,
      definition: {
        version: 1,
        name,
        source: name,
        directory: ONBOARDING_FOLDER,
        command: { executable: '/usr/bin/node', argv: ['watch.mjs'] },
        destination: 'inbox',
        allowedSessionIds: [],
        kinds: ['notify'],
      },
      configurationRevision: 1,
      revision: FIXTURE_HASH,
      state,
      runner: 'host',
      restarts: state === 'held' ? 3 : 0,
      issue: null,
      invalidLines: 0,
      delivered: 4,
      detail,
      exitCode: null,
    })),
  });

export const buildImportResult = (
  input: AdoptManagerImportInput,
): ManagerImportResult =>
  managerImportResultSchema.parse({
    requestId: input.requestId,
    outcomes: input.selected.map(({ key }) => ({
      key,
      status: 'created',
      reason: null,
    })),
  });

export const buildTrackedRepository = (
  clock: FixtureClock,
  directory: string | null = `${ONBOARDING_FOLDER}/nesvo`,
): TrackedRepository =>
  trackedRepositorySchema.parse({
    id: fixtureId(9305, 1),
    repository: 'nesvo-app/nesvo',
    directory,
    addedAt: clock.daysAgo(3),
  });

export const buildReviewerProfile = (clock: FixtureClock): ReviewerProfile =>
  reviewerProfileSchema.parse({
    id: fixtureId(9306, 1),
    revision: 1,
    name: 'Careful reviewer',
    provider: 'Codex',
    model: 'gpt-5.5',
    effort: null,
    findingTypes: [reviewFindingTypeSchema.options[0]],
    minimumSeverity: reviewSeveritySchema.options[0],
    maxFindings: 10,
    tone: 'neutral',
    language: 'English',
    includeSummary: true,
    createdAt: clock.daysAgo(2),
    updatedAt: clock.daysAgo(2),
  });
