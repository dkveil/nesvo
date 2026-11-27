import {
  agentOutputInstruction,
  parseAgentOutputs,
  parseDurationMs,
  stepResultLimits,
  workflowChildItemLimit,
  type Session,
  type StepAttempt,
  type WorkflowChildItem,
  type WorkflowChildSession,
} from '@nesvo/contracts';
import { setTimeout as delay } from 'node:timers/promises';
import type { AgentSkills } from '../agent-skills';
import { filterResultText } from '../evidence';
import {
  deterministicId,
  type StepExecutor,
  type StepOutcome,
} from '../runner';
import {
  attemptRecord,
  CORRECTION_NOTE,
  criteriaBlock,
  findingsText,
  verifierExecution,
} from './acceptance';

export type AgentTaskPorts = {
  child: StepExecutor;
  verify: StepExecutor;
  author: (sessionId: string | null) => Pick<Session, 'provider'> | undefined;
  session: (sessionId: string) => Session | undefined;
  children: (sessionId: string) => Session[];
  skills: (
    provider: Session['provider'],
    directory: string,
    names: readonly string[] | undefined,
    signal: AbortSignal,
  ) => Promise<AgentSkills>;
  correct: (
    sessionId: string,
    text: string,
    messageId: string,
  ) => 'sent' | 'busy';
};

export const activeAgentChild = (session: Session) =>
  session.status === 'running' || session.status === 'stopping';
const REPLY_EXCERPT = 800;
const SUMMARY_LINE = 300;
const LINE_BREAK = String.fromCharCode(10);
const POLL_MS = 500;
const DEFAULT_TIMEOUT_MS = 15 * 60_000;

const firstLine = (text: string) =>
  (text.trim().split(LINE_BREAK)[0] ?? '').trim().slice(0, SUMMARY_LINE);

const lastReply = (session: Session | undefined) =>
  session?.messages.findLast(
    message => message.author === 'agent' && message.state === 'completed',
  )?.body ?? '';

const childStatus = (session: Session) =>
  session.status === 'completed'
    ? ('passed' as const)
    : session.status === 'failed'
      ? ('failed' as const)
      : session.status === 'stopped'
        ? ('stopped' as const)
        : session.status === 'interrupted'
          ? ('interrupted' as const)
          : ('needs-attention' as const);

export function reportAgentChildren(children: readonly Session[], firstIndex: number) {
  return children
    .slice(0, workflowChildItemLimit - firstIndex)
    .map((child, index): WorkflowChildItem => ({
      index: index + firstIndex,
      title: child.title.slice(0, 100) || 'Session',
      sessionId: child.id,
      state: 'finished',
      reason: null,
      report: {
        status: childStatus(child),
        summary: filterResultText(
          lastReply(child).slice(0, REPLY_EXCERPT) ||
            child.error ||
            'No reply was recorded.',
        ),
        links: [],
        notes: [],
        outputs: {},
      },
    }));
}

export function createAgentTaskExecutor(ports: AgentTaskPorts): StepExecutor {
  return async execution => {
    const { definition, run, step, signal } = execution;
    const startedAt = step.startedAt ?? execution.now().toISOString();
    const deadline =
      Date.parse(startedAt) +
      (parseDurationMs(definition.timeout) ?? DEFAULT_TIMEOUT_MS);
    const notes: string[] = [];
    const attemptLog: StepAttempt[] = [];
    let items: WorkflowChildItem[] = [];
    const finish = (
      status: 'pass' | 'fail' | 'blocked',
      summary: string,
      outputs: Record<string, string> = {},
    ): StepOutcome => {
      const finishedAt = execution.now().toISOString();
      return {
        kind: 'result',
        result: {
          name: step.name,
          type: step.type,
          phase: step.phase,
          status,
          summary: filterResultText(summary).slice(0, stepResultLimits.summary),
          evidence: [],
          outputs,
          startedAt,
          finishedAt,
          durationMs: Math.max(
            0,
            Date.parse(finishedAt) - Date.parse(startedAt),
          ),
          cost: {
            usd: null,
            inputTokens: null,
            outputTokens: null,
            provider: null,
          },
          attempt: Math.max(step.attempt, 1),
          ...(items.length ? { items } : {}),
          ...(notes.length ? { notes } : {}),
          ...(attemptLog.length ? { attempts: attemptLog } : {}),
        },
      };
    };

    const provider: WorkflowChildSession['provider'] =
      definition.provider ??
      ports.author(run.sessionId)?.provider ??
      run.gateProvider;
    const literalProvider =
      provider === 'Claude Code' || provider === 'Codex'
        ? provider
        : run.gateProvider;
    const offered = await ports.skills(
      literalProvider,
      run.directory,
      definition.skills,
      signal,
    );
    if (signal.aborted) return { kind: 'interrupted' };
    if ('reason' in offered) return finish('blocked', offered.reason);
    if (offered.note) notes.push(offered.note);
    const prompt = [
      definition.body.trim(),
      ...(definition.criteria ? ['', ...criteriaBlock(definition.criteria)] : []),
      ...(offered.block ? ['', offered.block] : []),
      ...(definition.outputs
        ? ['', agentOutputInstruction(definition.outputs)]
        : []),
    ].join('\n');
    const mapping: WorkflowChildSession = {
      provider,
      model: definition.model ?? 'default',
      ...(definition.effort ? { effort: definition.effort } : {}),
      mode: definition.mode!,
      ...(definition.directory ? { directory: definition.directory } : {}),
      ...(definition.repository ? { repository: definition.repository } : {}),
      ...(definition.worktree ? { worktree: true } : {}),
      title: `${run.workflow.name} · ${step.name}`.slice(0, 100),
      ...(definition.browser || definition.needs.includes('browser')
        ? { browser: true }
        : {}),
      session_control: definition.session_control === true,
      mcp: definition.mcp,
      hooks: definition.hooks ?? true,
    };
    const started = await ports.child({
      ...execution,
      skillDirectories: offered.directories,
      definition: {
        ...definition,
        type: 'session',
        session: mapping,
        body: prompt,
      },
    });
    if (started.kind !== 'result') return started;
    items = [...(started.result.items ?? [])];
    const sessionId = items[0]?.sessionId ?? null;
    if (started.result.status !== 'pass' || !sessionId)
      return finish(
        started.result.status === 'blocked' ? 'blocked' : 'fail',
        started.result.summary,
      );
    const own = items[0]!;

    const settle = async () => {
      for (;;) {
        const active = [
          ports.session(sessionId),
          ...ports.children(sessionId),
        ].filter(session => session && activeAgentChild(session));
        if (!active.length) return true;
        if (Date.now() >= deadline) return false;
        await delay(POLL_MS, undefined, { signal });
      }
    };
    const reportChildren = () => {
      items = [own, ...reportAgentChildren(ports.children(sessionId), 1)];
    };

    const attempts = definition.attempts ?? 1;
    try {
      for (let attempt = 1; ; attempt++) {
        if (!(await settle())) {
          reportChildren();
          return finish(
            'fail',
            `Timed out after ${definition.timeout} while sessions started by this step were still running.`,
          );
        }
        const session = ports.session(sessionId);
        const reply = lastReply(session);
        if (session?.status === 'failed' || session?.status === 'stopped')
          return finish(
            'fail',
            session.error ?? `The step session ${session.status}.`,
          );
        let failure: string | null = null;
        let outputs: Record<string, string> = {};
        if (definition.outputs) {
          const parsed = parseAgentOutputs(reply, definition.outputs);
          if ('reason' in parsed) {
            failure = parsed.reason;
            attemptLog.push(attemptRecord(attempt, 'refused', failure));
          } else outputs = parsed.outputs;
        }
        if (!failure && definition.criteria) {
          const verdict = await ports.verify(
            verifierExecution(execution, sessionId, reply),
          );
          if (verdict.kind !== 'result') return verdict;
          if (verdict.result.status === 'blocked')
            return finish('blocked', verdict.result.summary, outputs);
          const accepted = verdict.result.status === 'pass';
          attemptLog.push(
            attemptRecord(
              attempt,
              accepted ? 'accepted' : 'refused',
              verdict.result.summary,
              verdict.result.evidence,
              execution.run.directory,
            ),
          );
          if (!accepted)
            failure = findingsText(
              verdict.result.summary,
              verdict.result.evidence,
            );
        } else if (!failure && definition.outputs)
          attemptLog.push(
            attemptRecord(attempt, 'accepted', 'The outputs were accepted.'),
          );
        reportChildren();
        if (!failure)
          return finish(
            'pass',
            firstLine(reply) || 'The step session finished.',
            outputs,
          );
        if (attempt >= attempts)
          return finish(
            'fail',
            attempts > 1
              ? `Not accepted after ${attempts} attempts. ${failure}`
              : failure,
          );
        const messageId = deterministicId(
          `agent-task-correction:${run.id}:${step.id}:${attempt}`,
        );
        const correction = [
          `${definition.criteria ? CORRECTION_NOTE : 'The result was not accepted. Address every finding below, then finish again'}${definition.outputs ? ' with the outputs block' : ''}.`,
          ...(definition.criteria
            ? ['', ...criteriaBlock(definition.criteria)]
            : []),
          '',
          'Findings:',
          failure,
        ].join(LINE_BREAK);
        while (ports.correct(sessionId, correction, messageId) === 'busy') {
          if (Date.now() >= deadline)
            return finish(
              'fail',
              `Timed out after ${definition.timeout} before the correction could be sent.`,
            );
          await delay(POLL_MS, undefined, { signal });
        }
        await delay(POLL_MS / 2, undefined, { signal });
      }
    } catch (error) {
      if (signal.aborted) return { kind: 'interrupted' };
      return finish(
        'fail',
        error instanceof Error ? error.message : 'The agent step failed.',
      );
    }
  };
}
