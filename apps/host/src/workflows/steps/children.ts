import {
  childLimitMessage,
  childLimitViolation,
  parseDurationMs,
  resolvedWorkflowChildSessionSchema,
  type ResolvedWorkflowChildSession,
  type ProviderUsage,
  type WorkflowChildItem,
  type WorkflowChildSession,
  type WorkflowItem,
} from '@nesvo/contracts';
import { setTimeout as delay } from 'node:timers/promises';
import { loadChildItems, renderChildTemplate } from '../child-items';
import { childStartWait } from '../child-resources';
import { ChildBrowserUnavailable, ChildSlotUnavailable, childReport, type ChildRuns } from '../child-runs';
import { filterResultText } from '../evidence';
import type { StepExecution, StepExecutor } from '../runner';
import { hostResult } from './host-result';

type Work = {
  item: WorkflowChildItem;
  source: WorkflowItem;
  prompt: string;
  session?: ResolvedWorkflowChildSession;
  directoryTemplated?: boolean;
};

const finished = (
  work: Work,
  report: NonNullable<WorkflowChildItem['report']>,
) => {
  work.item = { ...work.item, state: 'finished', reason: null, report };
};

function prepare(
  execution: StepExecution,
  session: WorkflowChildSession,
  source: WorkflowItem,
  index: number,
  requireTemplateLimits: boolean,
): Work {
  const work: Work = {
    source,
    prompt: '',
    item: {
      index,
      title: `Item ${index + 1}`,
      sessionId: null,
      state: 'waiting',
      reason: null,
      report: null,
    },
  };
  try {
    const expand = (value: string | undefined, limit: number) =>
      value === undefined
        ? undefined
        : renderChildTemplate(value, execution, source, index, limit);
    if (session.mode.includes('{{') && !session.max_mode && !execution.run.workflow.child_limits?.modes?.length)
      throw new Error('A templated child mode needs a declared session.max_mode or child_limits.modes.');
    if (requireTemplateLimits) {
      const limits = execution.run.workflow.child_limits;
      if (session.provider?.includes('{{') && !limits?.providers?.length)
        throw new Error('Require declared limits for templated values needs child_limits.providers.');
      if (session.model.includes('{{') && !limits?.models?.length)
        throw new Error('Require declared limits for templated values needs child_limits.models.');
      if (session.repository?.includes('{{') && !limits?.repositories?.length)
        throw new Error('Require declared limits for templated values needs child_limits.repositories.');
    }
    const rendered = {
      ...session,
      provider: expand(session.provider, 200),
      model: expand(session.model, 200),
      effort: expand(session.effort, 200),
      mode: expand(session.mode, 200),
      directory: expand(session.directory, 4096),
      repository: expand(session.repository, 200),
    };
    const expanded = resolvedWorkflowChildSessionSchema.safeParse(rendered);
    if (!expanded.success) {
      const issue = expanded.error.issues[0];
      const field = String(issue?.path[0] ?? 'mapping');
      const value = (rendered as Record<string, unknown>)[field];
      throw new Error(
        `Invalid child session ${field}${typeof value === 'string' ? ` "${value.slice(0, 100)}"` : ''} after template expansion: ${issue?.message ?? 'the value is not accepted'} Change session.${field} or the value it expands from.`,
      );
    }
    const violation = childLimitViolation(
      expanded.data,
      execution.run.workflow.child_limits,
    );
    if (violation)
      throw new Error(
        childLimitMessage(
          violation.field,
          violation.value,
          execution.run.workflow.name,
        ),
      );
    work.session = expanded.data;
    work.directoryTemplated = session.directory?.includes('{{') ?? false;
    const title = renderChildTemplate(
      session.title,
      execution,
      source,
      index,
      100,
    );
    work.item.title = filterResultText(title).slice(0, 100) || work.item.title;
    work.prompt = renderChildTemplate(
      execution.definition.body,
      execution,
      source,
      index,
      32_768,
    );
  } catch (error) {
    finished(
      work,
      childReport(
        'failed',
        error instanceof Error
          ? error.message
          : 'Could not render the child session.',
      ),
    );
  }
  return work;
}

const failurePolicy = (work: Work, fallback: string) =>
  typeof work.source === 'object' && Object.hasOwn(work.source, 'on_fail')
    ? work.source.on_fail
    : fallback;

async function childResult(
  execution: StepExecution,
  work: Work[],
  forceFailure: boolean,
) {
  const items = work.map(entry => entry.item);
  const count = items.filter(item => item.report?.status === 'passed').length;
  if (execution.definition.type === 'session') {
    const item = items[0]!;
    const report = item.report!;
    const result = hostResult(
      execution,
      report.status === 'passed' ? 'pass' : 'fail',
      report.summary,
      {
        ...report.outputs,
        status: report.status,
        summary: report.summary,
        ...(report.pr ? { pr: report.pr } : {}),
        ...(item.sessionId ? { sessionId: item.sessionId } : {}),
      },
    );
    if (execution.definition.session?.browser)
      result.result.evidence =
        (await execution.evidence.browserEvidence?.(execution.step)) ?? [];
    return { ...result, result: { ...result.result, items } };
  }
  const outputs: Record<string, string> = {
    total: String(items.length),
    passed: String(count),
  };
  const json = JSON.stringify(items);
  if (json.length <= 4000) outputs.items = json;
  const result = hostResult(
    execution,
    forceFailure ? 'fail' : 'pass',
    `${count} of ${items.length} child workflows passed.`,
    outputs,
  );
  return { ...result, result: { ...result.result, items } };
}

export function createChildExecutor(
  children: ChildRuns,
  readUsage: (
    provider: ResolvedWorkflowChildSession['provider'],
  ) => Promise<ProviderUsage>,
  reportBrowserWait?: (execution: StepExecution, item: number, detail: string) => void,
  requireTemplateLimits = () => false,
): StepExecutor {
  return async input => {
    const { definition, step } = input;
    const session = definition.session!;
    const policy = definition.policy;
    const duration = parseDurationMs(definition.timeout)!;
    const elapsed = input.now().getTime() - Date.parse(step.startedAt!);
    const timer = new AbortController();
    const timeout = setTimeout(
      () => timer.abort('timeout'),
      Math.max(0, duration - elapsed),
    );
    const execution = {
      ...input,
      signal: AbortSignal.any([input.signal, timer.signal]),
    };
    const work: Work[] = [];
    let saved = JSON.stringify(step.children);
    const save = () => {
      const items = work.map(entry => entry.item);
      const next = JSON.stringify(items);
      if (next !== saved && execution.saveChildren?.(items)) saved = next;
    };
    const attach = (entry: Work) => {
      const run = children.run(execution, entry.item.index);
      if (!run) return;
      entry.item = {
        ...entry.item,
        sessionId: run.sessionId,
        state: 'running',
      };
      const report = children.report(run);
      if (report) {
        const warning = entry.item.reason;
        finished(
          entry,
          warning
            ? { ...report, notes: [warning, ...report.notes].slice(0, 8) }
            : report,
        );
      }
    };
    const cancel = (status: 'stopped' | 'failed', summary: string) => {
      for (const entry of work) {
        if (entry.item.state === 'finished') continue;
        const run = children.run(execution, entry.item.index);
        if (run) children.stop(run);
        finished(entry, childReport(status, summary));
      }
      save();
    };
    try {
      if (execution.recovering) {
        for (const item of step.children ?? []) {
          const entry = { item, source: '', prompt: '' };
          work.push(entry);
          if (item.state === 'finished') continue;
          attach(entry);
          if (
            entry.item.state !== 'waiting' &&
            children.run(execution, item.index)
          )
            continue;
          entry.item = {
            ...item,
            sessionId: children.createdSessionId(execution, item.index),
          };
          finished(
            entry,
            childReport(
              'interrupted',
              'The host restarted before this child workflow started.',
            ),
          );
        }
        save();
        if (!work.length) return { kind: 'interrupted' };
      } else {
        const items = definition.items
          ? await loadChildItems(execution, definition.items)
          : [''];
        work.push(
          ...items.map((item, index) =>
            prepare(execution, session, item, index, requireTemplateLimits()),
          ),
        );
        save();
      }

      let stopRemaining = false;
      for (;;) {
        execution.signal.throwIfAborted();
        for (const entry of work)
          if (entry.item.state === 'running') attach(entry);
        save();
        const failed = work.filter(
          ({ item }) =>
            item.report &&
            item.report.status !== 'passed' &&
            item.report.status !== 'skipped',
        );
        const fallback = policy?.on_fail ?? 'fail-run';
        if (
          !execution.recovering &&
          failed.some(entry => failurePolicy(entry, fallback) === 'fail-run')
        ) {
          cancel('stopped', 'Stopped after a child workflow failed.');
          return childResult(execution, work, true);
        }
        stopRemaining ||=
          !execution.recovering &&
          failed.some(
            entry => failurePolicy(entry, fallback) === 'stop-remaining',
          );
        const waiting = work.filter(({ item }) => item.state === 'waiting');
        if (stopRemaining)
          for (const entry of waiting)
            finished(
              entry,
              childReport('skipped', 'Skipped after a child workflow failed.'),
            );
        save();
        const next = stopRemaining ? undefined : waiting[0];
        if (!next) {
          if (work.every(({ item }) => item.state === 'finished'))
            return childResult(
              execution,
              work,
              stopRemaining ||
                (execution.recovering === true && failed.length > 0),
            );
        } else {
          const selected = next.session!;
          const active = work.filter(
            ({ item }) => item.state === 'running',
          ).length;
          const wait =
            (policy
              ? await childStartWait(
                  execution,
                  selected.provider,
                  policy,
                  active,
                  () => readUsage(selected.provider),
                )
              : null) ??
            children.capacityWait(execution.run) ??
            children.folderWait(execution, selected);
          if (wait) {
            for (const entry of waiting)
              entry.item = { ...entry.item, reason: wait };
            save();
          } else {
            try {
              const { run: child, warning } = await children.start(
                execution,
                selected,
                {
                  index: next.item.index,
                  title: next.item.title,
                  prompt: next.prompt,
                  directoryTemplated: next.directoryTemplated ?? false,
                },
                () => {
                  next.item = { ...next.item, state: 'starting', reason: null };
                  save();
                },
              );
              next.item = { ...next.item, reason: warning };
              if (child.sessionId && definition.type === 'session')
                execution.link(child.sessionId);
              attach(next);
              save();
            } catch (error) {
              if (execution.signal.aborted) throw error;
              if (error instanceof ChildBrowserUnavailable || error instanceof ChildSlotUnavailable) {
                if (next.item.reason !== error.message)
                  reportBrowserWait?.(execution, next.item.index, error.message);
                next.item = { ...next.item, state: 'waiting', reason: error.message };
                save();
                await delay(1000, undefined, { signal: execution.signal });
                continue;
              }
              finished(
                next,
                childReport(
                  'failed',
                  error instanceof Error
                    ? error.message
                    : 'Could not start the child workflow.',
                ),
              );
              save();
            }
            continue;
          }
        }
        await delay(1000, undefined, { signal: execution.signal });
      }
    } catch (error) {
      if (input.signal.reason === 'shutdown') return { kind: 'interrupted' };
      if (input.signal.aborted) {
        cancel('stopped', 'The parent workflow was stopped.');
        return { kind: 'interrupted' };
      }
      if (timer.signal.aborted) {
        cancel('failed', 'The child workflow wait timed out.');
        return work.length
          ? childResult(execution, work, true)
          : hostResult(execution, 'fail', 'The child workflow wait timed out.');
      }
      cancel('failed', 'The child workflow could not continue.');
      return hostResult(
        execution,
        'fail',
        error instanceof Error
          ? error.message
          : 'The child workflow step failed.',
      );
    } finally {
      clearTimeout(timeout);
    }
  };
}
