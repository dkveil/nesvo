import type { Session } from '@/entities/session';
import { PROJECT_DIRECTORY, type SessionFactory } from './sessions';

export const APPROVAL_FINGERPRINT = 'c'.repeat(64);

export type Approval = Session['pendingApprovals'][number];
export type Delegation = Session['delegations'][number];
export type StageRecord = Session['stageRecords'][number];
export type QueuedMessage = Session['queue'][number];

export const commandApproval = (
  overrides: Partial<Approval> = {},
): Approval => ({
  id: 'approval-command-1',
  kind: 'command',
  title: 'Run bun test src/login',
  detail: 'bun test src/login --reporter=dot',
  directory: PROJECT_DIRECTORY,
  ...overrides,
});

export const fileChangeApproval = (
  overrides: Partial<Approval> = {},
): Approval => ({
  id: 'approval-file-1',
  kind: 'file-change',
  title: 'Edit src/login/login-form.tsx',
  detail:
    '--- a/src/login/login-form.tsx\n+++ b/src/login/login-form.tsx\n@@ -38,7 +38,9 @@\n-  <p id="email-error" hidden>\n+  <p id="email-error" hidden={!error}>\n     Enter a valid email address.\n   </p>',
  directory: PROJECT_DIRECTORY,
  fingerprint: APPROVAL_FINGERPRINT,
  allowPattern: { tool: 'Edit', pattern: 'src/login/**' },
  ...overrides,
});

export const toolApproval = (overrides: Partial<Approval> = {}): Approval => ({
  id: 'approval-tool-1',
  kind: 'tool',
  title: 'Use github.create_pull_request',
  detail: JSON.stringify(
    { owner: 'atlas', repo: 'atlas-web', title: 'Fix login validation' },
    null,
    2,
  ),
  directory: PROJECT_DIRECTORY,
  fingerprint: APPROVAL_FINGERPRINT,
  allowPattern: { tool: 'mcp__github__create_pull_request', pattern: '*' },
  ...overrides,
});

export const workerDelegation = (
  factory: SessionFactory,
  runId: string,
  overrides: Partial<Delegation> = {},
): Delegation => ({
  id: factory.id(),
  runId,
  title: 'Audit form accessibility',
  task: 'Check the login form for missing labels and focus order problems. Report findings only.',
  scope: 'src/login',
  directory: PROJECT_DIRECTORY,
  provider: 'Codex',
  model: 'gpt-5.5',
  mode: 'read-only',
  planFirst: false,
  status: 'pending',
  childSessionId: null,
  error: null,
  plan: null,
  planRound: 0,
  ...overrides,
});

export const ownerActor = {
  kind: 'owner',
  via: 'desktop',
  sessionId: null,
} as const;

export const stageQuestion = (
  factory: SessionFactory,
  runId: string,
  status: 'pending' | 'answered' = 'pending',
  kind: 'product' | 'technical' = 'product',
): StageRecord => ({
  id: factory.id(),
  at: factory.clock.minutesAgo(4),
  kind: 'question',
  runId,
  status,
  question: {
    question: 'Should the error message appear on blur or only after submit?',
    options: [
      {
        label: 'On blur',
        consequences: 'Users see problems early; may feel noisy.',
      },
      {
        label: 'After submit',
        consequences: 'Quieter, but errors surface late.',
      },
    ],
    recommendation: 'On blur, matching the signup form.',
    kind,
  },
  answer:
    status === 'answered'
      ? {
          at: factory.clock.minutesAgo(2),
          by: ownerActor,
          option: 'On blur',
          text: null,
          messageId: factory.id(),
        }
      : null,
});

export const planRecord = (
  factory: SessionFactory,
  planId: string,
  runId: string,
  round = 0,
): StageRecord => ({
  id: factory.id(),
  at: factory.clock.minutesAgo(6),
  kind: 'plan',
  planId,
  runId,
  round,
  text: '1. Show the email error when the field loses focus.\n2. Keep the typed password after a failed attempt.\n3. Add two tests for both cases.',
});

export const queuedMessage = (
  factory: SessionFactory,
  text: string,
  held = false,
): QueuedMessage => ({
  id: factory.id(),
  text,
  createdAt: factory.clock.minutesAgo(1),
  held,
});
