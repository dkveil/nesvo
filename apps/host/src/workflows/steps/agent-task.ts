import {
  agentOutputInstruction,
  parseAgentOutputs,
  parseDurationMs,
  stepResultLimits,
  type Evidence,
  type Provider,
  type Session,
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

const ACTIVE: readonly Session['status'][] = ['running', 'stopping'];
const REPLY_EXCERPT = 800;
const REPLY_CONTEXT = 6000;
const SUMMARY_LINE = 300;
const LINE_BREAK = String.fromCharCode(10);

const criteriaText = (criteria: string | readonly string[]) =>
  typeof criteria === 'string'
    ? criteria
    : criteria.map((item, index) => `${index + 1}. ${item}`).join('\n');

const note = (label: string, text: string): Evidence => ({
  kind: 'text',
  label: label.slice(0, stepResultLimits.evidenceLabel),
  path: null,
  text: filterResultText(text).slice(0, stepResultLimits.evidenceText),
  url: null,
});

const firstLine = (text: string) =>
  (text.trim().split(LINE_BREAK)[0] ?? '').trim().slice(0, SUMMARY_LINE);

const lastReply = (session: Session | undefined) =>
  session?.messages.findLast(
    message => message.author === 'agent' && message.state === 'completed',
  )?.body ?? '';

export function createAgentTaskExecutor(ports: AgentTaskPorts): StepExecutor {
  return async execution => {
    const { definition, run, step, signal } = execution;
    const startedAt = step.startedAt ?? execution.now().toISOString();
    const deadline =
      Date.parse(startedAt) + (parseDurationMs(definition.timeout) ?? 900_000);
    const evidence: Evidence[] = [];
    const notes: string[] = [];
    const finish = (
      status: 'pass' | 'fail' | 'blocked',
      summary: string,
      outputs: Record<string, string> = {},
      items?: unknown,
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
          evidence: evidence.slice(-stepResultLimits.evidence),
          outputs,
          startedAt,
          finishedAt,
          durationMs: Math.max(0, Date.parse(finishedAt) - Date.parse(startedAt)),
          cost: {
            usd: null,
            inputTokens: null,
            outputTokens: null,
            provider: null,
          },
          attempt: Math.max(step.attempt, 1),
          ...(items ? { items } : {}),
          ...(notes.length ? { notes } : {}),
        },
      } as StepOutcome;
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
    const item = (
      started.result as { items?: { sessionId: string | null }[] }
    ).items?.[0];
    const sessionId = item?.sessionId ?? null;
    if (started.result.status !== 'pass' || !sessionId)
      return finish(
        started.result.status === 'blocked' ? 'blocked' : 'fail',
        started.result.summary,
        {},
        (started.result as { items?: unknown }).items,
      );

    const settle = async () => {
      for (;;) {
        const active = [ports.session(sessionId), ...ports.children(sessionId)]
          .filter(session => session && ACTIVE.includes(session.status));
        if (!active.length) return true;
        if (Date.now() >= deadline) return false;
        await delay(500, undefined, { signal });
      }
    };
    const reportChildren = () => {
      for (const child of ports.children(sessionId))
        evidence.push(
          note(
            `Child session: ${child.title}`,
            `${child.provider} ${child.model}, ${child.mode}, ${child.status}. ${lastReply(child).slice(0, REPLY_EXCERPT) || child.error || 'No reply was recorded.'}`,
          ),
        );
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
        let failure: string | null = null;
        let outputs: Record<string, string> = {};
        if (session?.status === 'failed' || session?.status === 'stopped')
          return finish(
            'fail',
            session.error ?? `The step session ${session.status}.`,
          );
        if (definition.outputs) {
          const parsed = parseAgentOutputs(reply, definition.outputs);
          if ('reason' in parsed) failure = parsed.reason;
          else outputs = parsed.outputs;
        }
        if (!failure && definition.criteria) {
          const verifier = definition.verifier;
          const verdict = await ports.verify({
            ...execution,
            run: {
              ...run,
              sessionId,
              gateProvider: (verifier?.provider ?? run.gateProvider) as Provider,
              gateModel: verifier?.model ?? run.gateModel,
            },
            definition: {
              ...definition,
              mode: undefined,
              provider: verifier?.provider,
              model: verifier?.model,
              effort: verifier?.effort,
              commands: undefined,
              prompt_skill: undefined,
              skill: null,
              needs: [],
              body: [
                'Check the result of the step session against these acceptance criteria. Report one evidence item per criterion. Return fail when any criterion is not met.',
                '',
                criteriaText(definition.criteria),
              ].join('\n'),
            },
            stepReply: reply.slice(0, REPLY_CONTEXT) || '(no reply)',
            link: () => undefined,
          });
          if (verdict.kind !== 'result') return verdict;
          evidence.push(
            note(
              `Attempt ${attempt}: verifier ${verdict.result.status}`,
              verdict.result.summary,
            ),
            ...verdict.result.evidence,
          );
          if (verdict.result.status === 'blocked')
            return finish('blocked', verdict.result.summary, outputs);
          if (verdict.result.status !== 'pass')
            failure = [
              verdict.result.summary,
              ...verdict.result.evidence.map(
                entry => `- ${entry.label}: ${entry.text ?? ''}`,
              ),
            ].join('\n');
        } else if (failure)
          evidence.push(note(`Attempt ${attempt}: outputs refused`, failure));
        if (!failure) {
          reportChildren();
          return finish(
            'pass',
            [
              attempts > 1 ? `Accepted on attempt ${attempt} of ${attempts}.` : '',
              firstLine(reply) || 'The step session finished.',
            ]
              .filter(Boolean)
              .join(' '),
            outputs,
            (started.result as { items?: unknown }).items,
          );
        }
        if (attempt >= attempts) {
          reportChildren();
          return finish(
            'fail',
            attempts > 1
              ? `Not accepted after ${attempts} attempts. ${failure}`
              : failure,
          );
        }
        const messageId = deterministicId(
          `agent-task-correction:${run.id}:${step.id}:${attempt}`,
        );
        const correction = `The result was not accepted. Address every finding below, then finish again${definition.outputs ? ' with the outputs block' : ''}.\n\n${failure}`;
        while (ports.correct(sessionId, correction, messageId) === 'busy') {
          if (Date.now() >= deadline)
            return finish(
              'fail',
              `Timed out after ${definition.timeout} before the correction could be sent.`,
            );
          await delay(500, undefined, { signal });
        }
        await delay(250, undefined, { signal });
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
