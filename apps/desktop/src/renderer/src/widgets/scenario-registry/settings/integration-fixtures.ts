import {
  externalInboxDeviceSchema,
  externalSessionSettingsSchema,
  readonlyIntegrationReplySchema,
  readonlyMcpObservationSchema,
  type ExternalInboxDevice,
  type ExternalSessionSettings,
  type ReadonlyIntegrationReply,
  type ReadonlyMcpObservation,
  type Session,
} from '@nesvo/contracts';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import {
  RELEASE_SESSION_ID,
  settingsHash,
  settingsId,
  settingsIds,
} from './settings-fixtures';

const HOST_INSTANCE_ID = localComputer().instanceId;
export const CODEX_SESSION_ID = settingsId(51);
const HOOK_ID = settingsId(52);
const GITHUB_GRANT_ID = settingsId(53);
const RUNNER_DEVICE_ID = settingsId(54);
const ALERTS_DEVICE_ID = settingsId(55);

type CandidateSession = Pick<
  Session,
  | 'id'
  | 'title'
  | 'provider'
  | 'archivedAt'
  | 'parentId'
  | 'workflowRunId'
  | 'scheduledJobId'
>;

const candidate = (
  id: string,
  title: string,
  provider: Session['provider'],
): CandidateSession => ({
  id,
  title,
  provider,
  archivedAt: null,
  parentId: null,
  workflowRunId: null,
  scheduledJobId: null,
});

export const integrationSessions = [
  candidate(RELEASE_SESSION_ID, 'Release checklist', 'Claude Code'),
  candidate(CODEX_SESSION_ID, 'Refactor billing exports', 'Codex'),
];

const githubObservation = (
  hints: (boolean | null)[] = [true, true, null],
): ReadonlyMcpObservation =>
  readonlyMcpObservationSchema.parse({
    sessionId: RELEASE_SESSION_ID,
    server: 'github',
    transport: 'https',
    endpoint: 'https://api.githubcopilot.com/mcp/',
    tools: ['list_issues', 'get_pull_request', 'create_issue'].map(
      (name, index) => ({
        name,
        digest: settingsHash('e'),
        readOnlyHint: hints[index] ?? null,
      }),
    ),
    revision: settingsHash('f'),
  });

export const observationReply = (
  hints?: (boolean | null)[],
): ReadonlyIntegrationReply =>
  readonlyIntegrationReplySchema.parse({
    action: 'inspect-mcp',
    observation: githubObservation(hints),
  });

export const hookReviewReply = (): ReadonlyIntegrationReply =>
  readonlyIntegrationReplySchema.parse({
    action: 'inspect-hook',
    hook: {
      name: 'Load project context',
      matcher: 'startup',
      executable: '/usr/local/bin/node',
      argv: ['/Users/dev/projects/atlas-api/scripts/context.mjs', '--plan'],
      revision: settingsHash('a'),
    },
  });

export const integrationListing = (
  context: ScenarioContext,
  {
    grants = true,
    hooks = true,
    history = true,
  }: { grants?: boolean; hooks?: boolean; history?: boolean } = {},
): ReadonlyIntegrationReply => {
  const historyId = settingsIds(5);
  const entry = (
    action: string,
    hours: number,
    extra: { tool?: string | null; hook?: string },
  ) => ({
    id: historyId(),
    grantId: extra.hook ? HOOK_ID : GITHUB_GRANT_ID,
    sessionId: RELEASE_SESSION_ID,
    hostId: HOST_INSTANCE_ID,
    runId: null,
    action,
    actor: 'operator',
    tool: extra.tool ?? null,
    ...(extra.hook ? { hook: extra.hook } : {}),
    revision: settingsHash('f'),
    at: context.clock.hoursAgo(hours),
  });
  return readonlyIntegrationReplySchema.parse({
    action: 'read',
    grants: grants
      ? [
          {
            ...githubObservation(),
            id: GITHUB_GRANT_ID,
            profileId: null,
            selection: { kind: 'tool', tool: 'list_issues' },
            createdAt: context.clock.daysAgo(3),
          },
          {
            ...githubObservation(),
            sessionId: CODEX_SESSION_ID,
            id: settingsId(56),
            profileId: null,
            selection: { kind: 'server' },
            createdAt: context.clock.daysAgo(1),
          },
        ]
      : [],
    hooks: hooks
      ? [
          {
            id: HOOK_ID,
            sessionId: RELEASE_SESSION_ID,
            name: 'Load project context',
            matcher: 'startup',
            revision: settingsHash('a'),
            enabled: true,
          },
        ]
      : [],
    claudeHookReason:
      'Approved SessionStart commands run before each Plan turn with Claude Code permissions.',
    codexHookReason:
      'Codex runs its own hooks in Read-only mode; Nesvo does not add commands there.',
    claudeMcpReason:
      'Approved MCP tools answer without a one-time approval in Plan mode.',
    history: history
      ? [
          entry('launch-hook', 1, { hook: 'Load project context' }),
          entry('invoke', 2, { tool: 'list_issues' }),
          entry('approve-hook', 20, { hook: 'Load project context' }),
          entry('approve', 72, { tool: 'list_issues' }),
          entry('revoke', 96, { tool: 'create_issue' }),
        ]
      : [],
  });
};

export const inboxDevices = (
  context: ScenarioContext,
): ExternalInboxDevice[] => [
  externalInboxDeviceSchema.parse({
    id: RUNNER_DEVICE_ID,
    name: 'Release runner',
    createdAt: context.clock.daysAgo(9),
  }),
  externalInboxDeviceSchema.parse({
    id: ALERTS_DEVICE_ID,
    name: 'Grafana alerts',
    createdAt: context.clock.daysAgo(2),
  }),
];

export const externalSettings = (
  context: ScenarioContext,
  { routes = true, history = true } = {},
): ExternalSessionSettings => {
  const id = settingsIds(6);
  const routeId = id();
  const receipt = (
    source: string,
    status: string,
    minutes: number,
    reason: string | null = null,
  ) => ({
    receipt: {
      id: id(),
      computerId: HOST_INSTANCE_ID,
      source,
      provenance: {
        kind: 'device',
        id: RUNNER_DEVICE_ID,
        label: 'Release runner',
      },
      kind: 'send',
      destination: 'session',
      status,
      sessionId: RELEASE_SESSION_ID,
      groupId: null,
      inboxId: null,
      at: context.clock.minutesAgo(minutes),
      reason,
    },
    text: 'Deploy of atlas-api 4.2.0 finished on staging.',
    changes: [],
  });
  return externalSessionSettingsSchema.parse({
    routes: routes
      ? [
          {
            id: routeId,
            deviceId: RUNNER_DEVICE_ID,
            source: 'ci-deploys',
            destination: 'session',
            kinds: ['send', 'notify'],
            sessions: [],
            revision: settingsHash('b'),
            at: context.clock.daysAgo(4),
          },
          {
            id: id(),
            deviceId: ALERTS_DEVICE_ID,
            source: 'grafana',
            destination: 'inbox',
            kinds: ['notify'],
            sessions: [],
            revision: settingsHash('c'),
            at: context.clock.daysAgo(1),
          },
        ]
      : [],
    messages: history
      ? [
          receipt('ci-deploys', 'delivered', 8),
          receipt('ci-deploys', 'queued', 25),
          receipt(
            'ci-deploys',
            'rejected',
            90,
            'The target session is archived.',
          ),
        ]
      : [],
    rulesHistory: history
      ? [
          {
            actionId: id(),
            action: 'save-route',
            target: routeId,
            at: context.clock.daysAgo(4),
            revision: settingsHash('b'),
          },
          {
            actionId: id(),
            action: 'dismiss',
            target: routeId,
            at: context.clock.daysAgo(2),
            revision: settingsHash('b'),
          },
        ]
      : [],
  });
};
