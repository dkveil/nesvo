import { type HostRequest } from '@nesvo/contracts';

const WORKTREE_REQUEST_TIMEOUT_MS = 120_000;
const WORKTREE_FORK_TIMEOUT_MS = 180_000;
const LONG_REQUEST_TIMEOUT_MS = 60_000;
const TRANSCRIPT_COST_REQUEST_TIMEOUT_MS = 180_000;
const USAGE_REQUEST_TIMEOUT_MS = 40_000;
const PROVIDER_REQUEST_TIMEOUT_MS = 30_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

const longRequests = new Set<HostRequest['method']>([
  'health',
  'list-sessions',
  'list-reviews',
  'discover-skills',
  'review-working-rules',
  'list-mcp-servers',
  'trust-repository-mcp',
  'start-workflow-task',
  'workflow-assistant-send',
  'act-on-pull-request',
  'publish-pull-request-review',
  'list-tracked-pull-requests',
  'backup-database',
  'run-session-worktree-setup',
  'search-transcripts',
  'start-worktree-recipe-trial',
  'stop-worktree-recipe-trial',
  'decide-session-worktree-recipe',
]);

const providerRequests = new Set<HostRequest['method']>([
  'claude-status',
  'codex-status',
  'create-session',
  'create-provider-profile',
  'list-conversations',
  'adopt-conversation',
  'list-claude-commands',
  'set-session-mcp',
  'list-pull-requests',
  'add-tracked-repository',
  'suggest-tracked-repositories',
  'read-pull-request',
  'read-pull-request-files',
  'read-pull-request-threads',
  'find-session-pull-request',
  'start-pull-request-review',
  'read-session-worktree',
  'read-session-worktree-setup',
  'match-worktree-recipe',
  'save-worktree-recipe',
]);

const createsWorktree = (method: HostRequest['method'], input: unknown) =>
  method === 'create-session' &&
  typeof input === 'object' &&
  input !== null &&
  'isolation' in input &&
  !!input.isolation;

export const requestTimeoutMs = (
  method: HostRequest['method'],
  input?: unknown,
) => {
  if (method === 'create-session')
    return (
      300_000 +
      (createsWorktree(method, input)
        ? WORKTREE_REQUEST_TIMEOUT_MS
        : PROVIDER_REQUEST_TIMEOUT_MS)
    );
  if (method === 'list-manager-import' || method === 'adopt-manager-import')
    return TRANSCRIPT_COST_REQUEST_TIMEOUT_MS;
  if (
    method === 'fork-session' &&
    typeof input === 'object' &&
    input !== null &&
    'worktree' in input &&
    input.worktree
  )
    return WORKTREE_FORK_TIMEOUT_MS;
  if (
    method === 'finish-session-worktree' ||
    method === 'remove-orphaned-session-worktree'
  )
    return WORKTREE_REQUEST_TIMEOUT_MS;
  if (method === 'read-costs' || method === 'list-cost-budgets')
    return TRANSCRIPT_COST_REQUEST_TIMEOUT_MS;
  if (method === 'mcp-connections')
    return input &&
      typeof input === 'object' &&
      'action' in input &&
      input.action
      ? 300_000
      : PROVIDER_REQUEST_TIMEOUT_MS;
  if (longRequests.has(method)) return LONG_REQUEST_TIMEOUT_MS;
  if (method === 'provider-usage') return USAGE_REQUEST_TIMEOUT_MS;
  if (providerRequests.has(method)) return PROVIDER_REQUEST_TIMEOUT_MS;
  return DEFAULT_REQUEST_TIMEOUT_MS;
};
