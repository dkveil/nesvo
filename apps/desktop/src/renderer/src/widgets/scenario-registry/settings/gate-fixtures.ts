import {
  providerUsageGateSettingsSchema,
  worktreeProviderReplySchema,
  type ProviderUsageGateSettings,
  type WorktreeProviderReply,
} from '@nesvo/contracts';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import {
  RELEASE_SESSION_ID,
  settingsHash,
  settingsId,
  settingsIds,
  WORK_PROFILE_ID,
} from './settings-fixtures';

const HOST_INSTANCE_ID = localComputer().instanceId;
const EXTERNAL_PROVIDER_ID = settingsId(61);
const UNCERTAIN_RECEIPT_ID = settingsId(62);

type GateParts = {
  policies?: boolean;
  profilePolicies?: boolean;
  holds?: boolean;
  history?: boolean;
};

export const usageGates = (
  context: ScenarioContext,
  {
    policies = true,
    profilePolicies = false,
    holds = false,
    history = true,
  }: GateParts = {},
): ProviderUsageGateSettings => {
  const id = settingsIds(7);
  const historyEntry = (action: string, hours: number) => ({
    id: id(),
    action,
    hostId: HOST_INSTANCE_ID,
    actor: 'operator',
    target: { provider: 'Claude Code', profileId: WORK_PROFILE_ID },
    holdId: null,
    at: context.clock.hoursAgo(hours),
    revision: settingsHash('a'),
  });
  return providerUsageGateSettingsSchema.parse({
    policies: policies
      ? [
          {
            provider: 'Claude Code',
            profileId: WORK_PROFILE_ID,
            policy: 'hold',
            threshold: 90,
            onUnavailable: 'warn',
            windows: [],
          },
          {
            provider: 'Codex',
            profileId: null,
            policy: 'warn',
            threshold: 75,
            onUnavailable: 'hold',
            windows: ['weekly'],
          },
        ]
      : [],
    profilePolicies: profilePolicies
      ? [
          {
            id: settingsHash('b'),
            revision: settingsHash('c'),
            canRelease: true,
            provider: 'Claude Code',
            profileId: null,
            policy: 'hold',
            threshold: 95,
            onUnavailable: 'warn',
            windows: ['five-hour', 'weekly'],
          },
          {
            id: settingsHash('d'),
            revision: settingsHash('e'),
            canRelease: false,
            provider: 'Codex',
            profileId: null,
            policy: 'warn',
            threshold: 80,
            onUnavailable: 'warn',
            windows: ['weekly'],
          },
        ]
      : [],
    holds: holds
      ? [
          {
            id: id(),
            revision: settingsHash('f'),
            kind: 'turn',
            title: 'Release checklist',
            sessionId: RELEASE_SESSION_ID,
            model: 'opus',
            createdAt: context.clock.minutesAgo(40),
            status: 'held',
            provider: 'Claude Code',
            profileId: WORK_PROFILE_ID,
            evidence: {
              state: 'held',
              reason: '92% of the five-hour window is used.',
              sampledAt: context.clock.minutesAgo(3),
              resetsAt: context.clock.minutesAhead(95),
              windowId: 'five-hour',
              usedPercent: 92,
            },
          },
          {
            id: id(),
            revision: settingsHash('a'),
            kind: 'create',
            title: 'Nightly triage',
            sessionId: null,
            model: 'gpt-5.5',
            createdAt: context.clock.hoursAgo(6),
            status: 'ready',
            provider: 'Codex',
            profileId: null,
            evidence: {
              state: 'allowed',
              reason: null,
              sampledAt: context.clock.minutesAgo(1),
              resetsAt: null,
              windowId: 'weekly',
              usedPercent: 41,
            },
          },
        ]
      : [],
    history: history
      ? [
          historyEntry('hold', 1),
          historyEntry('warn', 5),
          historyEntry('save', 30),
        ]
      : [],
  });
};

type ProviderParts = { providers?: boolean; history?: boolean };

export const worktreeProviders = (
  context: ScenarioContext,
  { providers = true, history = true }: ProviderParts = {},
): WorktreeProviderReply => {
  const id = settingsIds(8);
  const receipt = (
    operation: string,
    state: string,
    hours: number,
    detail: string | null = null,
    actionId = id(),
  ) => ({
    actionId,
    operation,
    providerId: EXTERNAL_PROVIDER_ID,
    fingerprint: settingsHash('b'),
    sessionId: RELEASE_SESSION_ID,
    state,
    at: context.clock.hoursAgo(hours),
    exitCode: state === 'failed' ? 2 : null,
    detail,
  });
  return worktreeProviderReplySchema.parse({
    action: 'read',
    providers: providers
      ? [
          {
            providerId: EXTERNAL_PROVIDER_ID,
            name: 'Monorepo sparse checkouts',
            kind: 'external',
            scope: { kind: 'pattern', pattern: 'github.com/atlas-labs/*' },
            fingerprint: settingsHash('b'),
          },
          {
            providerId: settingsId(63),
            name: 'Prototype worktrees',
            kind: 'external',
            scope: {
              kind: 'repository',
              directory: '/Users/dev/scratch/prototype',
            },
            fingerprint: settingsHash('c'),
          },
        ]
      : [],
    history: history
      ? [
          receipt(
            'create',
            'uncertain',
            1,
            'The provider timed out after 30 s.',
            UNCERTAIN_RECEIPT_ID,
          ),
          receipt('remove', 'succeeded', 4),
          receipt('list', 'failed', 9, 'Exited with code 2.'),
          receipt('approve', 'succeeded', 48),
        ]
      : [],
  });
};

export const providerInspection = (): WorktreeProviderReply =>
  worktreeProviderReplySchema.parse({
    action: 'inspect',
    fingerprint: settingsHash('b'),
    scope: 'Repositories matching github.com/atlas-labs/*',
    commands: [
      {
        operation: 'create',
        executable: '/usr/local/bin/sparse-worktree',
        argv: ['create', '--branch', '{branch}'],
      },
      {
        operation: 'remove',
        executable: '/usr/local/bin/sparse-worktree',
        argv: ['remove', '{checkout}'],
      },
      {
        operation: 'list',
        executable: '/usr/local/bin/sparse-worktree',
        argv: ['list', '--json'],
      },
    ],
    roots: ['/Users/dev/worktrees/atlas'],
  });

export const reconciliation = (): WorktreeProviderReply =>
  worktreeProviderReplySchema.parse({
    action: 'reconcile',
    decision: 'checkout-present',
    checkout: '/Users/dev/worktrees/atlas/release-checklist',
    detail:
      'Git lists the checkout on branch nesvo/release-checklist. The create step finished.',
    receiptId: UNCERTAIN_RECEIPT_ID,
  });

export const EXTERNAL_PROVIDER_DEFINITION = JSON.stringify(
  {
    version: 1,
    kind: 'external',
    name: 'Monorepo sparse checkouts',
    scope: { kind: 'pattern', pattern: 'github.com/atlas-labs/*' },
    checkoutRoots: ['/Users/dev/worktrees/atlas'],
    create: {
      executable: '/usr/local/bin/sparse-worktree',
      argv: ['create'],
    },
    remove: {
      executable: '/usr/local/bin/sparse-worktree',
      argv: ['remove'],
    },
    list: {
      executable: '/usr/local/bin/sparse-worktree',
      argv: ['list', '--json'],
    },
  },
  null,
  2,
);
