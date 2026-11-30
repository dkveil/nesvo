import {
  parseDurationMs,
  type ResolvedStep,
  type SessionInterruption,
} from '@nesvo/contracts';
import { setTimeout as delay } from 'node:timers/promises';
import type { CodexResult } from '../providers/codex';
import {
  recoveryWorkspace,
  sameRecoveryWorkspace,
} from '../workspace/recovery-evidence';

export type RecoveryPolicy = Pick<
  ResolvedStep,
  'retry_on' | 'retries' | 'retry_backoff'
>;
type Reason = 'lost' | 'limit' | 'failed';

export async function recoverWorkflowTurn(input: {
  policy: RecoveryPolicy;
  initial: CodexResult;
  eligible: () => boolean;
  directory: string;
  originalWorkspace: SessionInterruption['workspace'] | null;
  signal: AbortSignal;
  notify: (cause: Reason, detail: string, index: number) => void;
  resume: (prompt: string, index: number) => Promise<CodexResult>;
  limitReset?: () => Promise<string | null>;
  writable?: boolean;
  pushRecorded?: () => boolean;
}): Promise<CodexResult> {
  let result = input.initial;
  let lost = 0;
  let failures = 0;
  let notices = 0;
  let lastReset = 0;
  const policy = input.policy;
  const enabled =
    policy.retry_on ??
    (policy.retries ? ['lost', 'failed', 'limit'] : ['lost', 'limit']);
  while (input.eligible() && result.processClosureConfirmed) {
    const cause: Reason | null = result.limit
      ? 'limit'
      : result.interruption === 'provider-disconnected'
        ? 'lost'
        : result.status === 'failed'
          ? 'failed'
          : null;
    if (!cause || !enabled.some(value => value === cause)) break;
    let wait = policy.retry_backoff
      ? (parseDurationMs(policy.retry_backoff) ?? 0)
      : 0;
    if (cause === 'lost') {
      if (lost++)
        return {
          ...result,
          error: 'The provider disconnected again after one recovery attempt. Review both attempts in the session before continuing.',
        };
    } else if (cause === 'failed') {
      if (failures++ >= policy.retries) break;
    } else {
      const reset = Date.parse(
        result.limit!.resetsAt ?? (await input.limitReset?.()) ?? '',
      );
      if (!Number.isFinite(reset) || reset <= lastReset || reset <= Date.now())
        break;
      lastReset = reset;
      wait = reset - Date.now();
    }
    const detail =
      cause === 'limit'
        ? 'Waiting for the provider limit to reset at ' +
          new Date(lastReset).toISOString() +
          '.'
        : cause === 'lost'
          ? 'Provider process lost. The workflow coordinator is resuming the same thread once.'
          : 'The provider reported failure. The workflow coordinator is resuming attempt ' +
            failures +
            '.';
    input.notify(cause, detail, ++notices);
    const readyAt = Date.now() + wait;
    while (readyAt > Date.now()) {
      await delay(Math.min(readyAt - Date.now(), 60_000), undefined, {
        signal: input.signal,
      });
    }
    if (!input.eligible()) break;
    const workspace = await recoveryWorkspace(input.directory, input.signal, input.writable);
    if (
      !input.eligible() ||
      !workspace ||
      (input.writable
        ? input.originalWorkspace?.identity !== workspace.identity
        : !sameRecoveryWorkspace(input.originalWorkspace, workspace))
    )
      break;
    result = await input.resume(
      (input.writable
        ? 'Continue the interrupted writable assignment on this same thread and workspace. Inspect the recorded state before acting. Do not repeat commands, writes, pushes or decisions from the interrupted attempt. Recovery facts: '
        : 'Continue the interrupted read-only assignment on this same thread. The workflow coordinator verified the host workspace. No tool calls or external operations were observed. Recovery facts: ') +
        JSON.stringify({
          cause,
          directory: input.directory,
          head: workspace.head,
          upstreamTrackingCommit: workspace.upstream,
          ...(input.writable ? {
            branch: workspace.branch,
            dirty: workspace.dirty,
            pushRecorded: input.pushRecorded?.() ?? false,
          } : {}),
        }),
      notices,
    );
  }
  return result;
}
