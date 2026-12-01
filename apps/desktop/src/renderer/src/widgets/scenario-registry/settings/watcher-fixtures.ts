import {
  sessionMessageWatcherReplySchema,
  type SessionMessageWatcherReply,
} from '@nesvo/contracts';
import type { ScenarioContext } from '../scenario';
import { settingsHash, settingsId, settingsIds } from './settings-fixtures';

const PLATFORM_GROUP_ID = settingsId(71);
const TICKETS_WATCHER_ID = settingsId(72);
const DEPLOY_WATCHER_ID = settingsId(73);
const ALERTS_WATCHER_ID = settingsId(74);
const TRIAGE_SESSION_ID = settingsId(75);
const DEPLOY_SESSION_ID = settingsId(76);
const ONCALL_SESSION_ID = settingsId(77);
const PROJECT_DIRECTORY = '/Users/dev/projects/atlas-api';

export const watcherGroups = [{ id: PLATFORM_GROUP_ID, name: 'Platform' }];

export const watcherSessions = [
  {
    id: TRIAGE_SESSION_ID,
    title: 'Ticket triage',
    mode: 'read-only',
    groupId: PLATFORM_GROUP_ID,
  },
  {
    id: DEPLOY_SESSION_ID,
    title: 'Deploy follow-up',
    mode: 'accept-edits',
    groupId: PLATFORM_GROUP_ID,
  },
  {
    id: ONCALL_SESSION_ID,
    title: 'On-call notes',
    mode: 'accept-edits',
    groupId: PLATFORM_GROUP_ID,
  },
];

export const defaultWatcherSession = {
  id: TRIAGE_SESSION_ID,
  directory: PROJECT_DIRECTORY,
};

const command = (script: string) => ({
  executable: '/usr/local/bin/node',
  argv: [`${PROJECT_DIRECTORY}/scripts/${script}`, '--follow'],
  files: [],
  timeoutMs: 300_000,
});

const watcher = (
  id: string,
  name: string,
  source: string,
  state: 'idle' | 'running' | 'held',
  definition: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) => ({
  id,
  name,
  source,
  defaultSessionId: null,
  definition: {
    version: 1,
    name,
    source,
    directory: PROJECT_DIRECTORY,
    allowedSessionIds: [],
    kinds: ['notify'],
    format: 'json',
    onSuccess: 'restart',
    maxFailures: 8,
    ...definition,
  },
  configurationRevision: 2,
  revision: settingsHash('a'),
  state,
  runner: state === 'running' ? 'host' : null,
  restarts: 0,
  issue: null,
  invalidLines: 0,
  delivered: 0,
  detail: null,
  exitCode: null,
  ...extra,
});

export const watcherListing = (
  context: ScenarioContext,
  { watchers = true, wake = true } = {},
): SessionMessageWatcherReply => {
  const id = settingsIds(9);
  const history = (
    watcherId: string,
    action: string,
    hours: number,
    actor = 'owner',
  ) => ({
    id: id(),
    watcherId,
    action,
    actor,
    revision: settingsHash('a'),
    at: context.clock.hoursAgo(hours),
    detail: null,
  });
  return sessionMessageWatcherReplySchema.parse({
    action: 'read',
    watchers: watchers
      ? [
          watcher(
            TICKETS_WATCHER_ID,
            'Ticket events',
            'Ticket system',
            'running',
            {
              command: command('tickets.mjs'),
              destination: 'session',
              titleGroup: { kind: 'id', id: PLATFORM_GROUP_ID },
              kinds: ['notify', 'send'],
              startWithApp: true,
            },
            { delivered: 42, invalidLines: 1 },
          ),
          watcher(
            DEPLOY_WATCHER_ID,
            'Deploy log',
            'CI deploys',
            'idle',
            {
              command: command('deploys.mjs'),
              destination: 'session',
              defaultSessionId: DEPLOY_SESSION_ID,
              allowedSessionIds: [DEPLOY_SESSION_ID],
              format: 'text',
            },
            { delivered: 7 },
          ),
          watcher(
            ALERTS_WATCHER_ID,
            'Pager alerts',
            'Pager',
            'held',
            {
              command: command('pager.mjs'),
              destination: 'inbox',
              onSuccess: 'once',
            },
            {
              restarts: 8,
              issue:
                'Stopped after 8 failures: the command exited with code 1.',
              exitCode: 1,
            },
          ),
        ]
      : [],
    wake: wake
      ? [
          { sessionId: DEPLOY_SESSION_ID, writeCapable: true },
          { sessionId: ONCALL_SESSION_ID, writeCapable: false },
        ]
      : [],
    history: watchers
      ? [
          history(TICKETS_WATCHER_ID, 'restart', 2, 'system'),
          history(TICKETS_WATCHER_ID, 'start', 26),
          history(TICKETS_WATCHER_ID, 'approve', 27),
          history(ALERTS_WATCHER_ID, 'held', 4, 'system'),
        ]
      : [],
  });
};

export const watcherInspection = (): SessionMessageWatcherReply =>
  sessionMessageWatcherReplySchema.parse({
    action: 'inspect',
    revision: settingsHash('b'),
    cwd: PROJECT_DIRECTORY,
    executable: '/usr/local/bin/node',
    argv: [`${PROJECT_DIRECTORY}/scripts/tickets.mjs`, '--follow'],
  });
