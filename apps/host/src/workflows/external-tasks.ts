import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import {
  externalInboxPostSchema,
  externalTaskStepSchema,
  externalTaskQuestionSchema,
  parseDurationMs,
  type ExternalTaskQuestion,
} from '@nesvo/contracts';
import type { InboxRules } from '../inbox-rules/service';
import { SessionError } from '../sessions/session-error';
import { redactLogMessage } from '../log-redaction';
import { BranchLeaseStore, targetForBranch } from '../workspace/branch-leases';
import { loadExternalAdapter } from './external-adapter';
import { renderChildTemplate } from './child-items';
import {
  deterministicId,
  type StepExecution,
  type StepOutcome,
} from './runner';
import { hostResult } from './steps/host-result';
import { parseStepOutputs } from './steps/outputs';

type Adapter = Awaited<ReturnType<typeof loadExternalAdapter>>;
const readQuestion = (raw: unknown): ExternalTaskQuestion => {
  const q = externalTaskQuestionSchema.parse(raw);
  if ([...q.actions, q.id, q.revision].some(s => redactLogMessage(s) !== s))
    throw Error(
      'The adapter returned a credential in a question identifier or action.',
    );
  return {
    ...q,
    title: redactLogMessage(q.title),
    body: redactLogMessage(q.body),
  };
};
type Row = {
  step_id: string;
  run_id: string;
  adapter: string;
  digest: string;
  task_id: string | null;
  cursor: string;
  state: string;
  inputs: string;
  question: string | null;
  inbox_id: string | null;
  delivery: string;
  last_error: string | null;
  result: string | null;
};
const digest = (v: string) => createHash('sha256').update(v).digest('hex');
function field(json: unknown, path: string): unknown {
  for (const part of path.split('.')) {
    if (!json || typeof json !== 'object' || !Object.hasOwn(json, part))
      return undefined;
    json = (json as Record<string, unknown>)[part];
  }
  return json;
}
function simple(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number')
    throw Error('Adapter response is missing a scalar value.');
  const text = String(value);
  if (!text || text.length > 512 || /[\x00-\x1f]/.test(text))
    throw Error('Adapter returned an invalid identifier or state.');
  return text;
}
export class ExternalTasks {
  private readonly pendingAnswers = new Set<string>();
  constructor(
    private readonly db: DatabaseSync,
    private readonly root: string,
    private readonly inbox: InboxRules,
    private readonly topic: (sessionId: string | null) => string,
    private readonly maxActive = 4,
  ) {
    db.exec(`CREATE TABLE IF NOT EXISTS external_workflow_tasks (
      step_id TEXT PRIMARY KEY REFERENCES workflow_steps(id) ON DELETE CASCADE,logical_key TEXT NOT NULL UNIQUE,run_id TEXT NOT NULL,adapter TEXT NOT NULL,digest TEXT NOT NULL,
      task_id TEXT,cursor TEXT NOT NULL DEFAULT '',state TEXT NOT NULL,inputs TEXT NOT NULL,
      question TEXT,inbox_id TEXT UNIQUE,delivery TEXT NOT NULL DEFAULT 'pending',last_error TEXT,result TEXT
    ); CREATE TABLE IF NOT EXISTS external_task_history (
      sequence INTEGER PRIMARY KEY,step_id TEXT NOT NULL REFERENCES workflow_steps(id) ON DELETE CASCADE,at TEXT NOT NULL,actor TEXT NOT NULL,detail TEXT NOT NULL
    ); CREATE INDEX IF NOT EXISTS external_task_step_history ON external_task_history(step_id,sequence);`);
  }
  private transact<T>(write: () => T): T {
    this.db.exec('SAVEPOINT external_task_update');
    try {
      const value = write();
      this.db.exec('RELEASE external_task_update');
      return value;
    } catch (error) {
      this.db.exec(
        'ROLLBACK TO external_task_update; RELEASE external_task_update',
      );
      throw error;
    }
  }
  private row(step: string) {
    return this.db
      .prepare('SELECT * FROM external_workflow_tasks WHERE step_id=?')
      .get(step) as Row | undefined;
  }
  private log(step: string, actor: string, detail: string) {
    this.db
      .prepare(
        'INSERT INTO external_task_history(step_id,at,actor,detail) VALUES(?,?,?,?)',
      )
      .run(
        step,
        new Date().toISOString(),
        actor,
        redactLogMessage(detail).slice(0, 8192),
      );
  }
  private load(stepId: string, name: string, signal: AbortSignal) {
    return loadExternalAdapter(
      this.root,
      name,
      signal,
      (operation, code, stderr) => {
        if (
          stderr ||
          code !== 0 ||
          ['start', 'cancel', 'result'].includes(operation) ||
          operation.startsWith('answer:')
        )
          this.log(
            stepId,
            'adapter',
            operation +
              ' exited ' +
              String(code) +
              (stderr ? ': ' + stderr : ''),
          );
      },
    );
  }
  private async evidence(execution: StepExecution) {
    const rows = this.db
      .prepare(
        'SELECT at,actor,detail FROM external_task_history WHERE step_id=? ORDER BY sequence DESC LIMIT 128',
      )
      .all(execution.step.id);
    const path = 'external-task.log';
    await execution.evidence.write(
      execution.step,
      path,
      rows
        .reverse()
        .map(row => row.at + ' ' + row.actor + ': ' + row.detail)
        .join('\n'),
    );
    return [
      {
        kind: 'log' as const,
        label: 'Adapter history',
        path,
        text: null,
        url: null,
      },
    ];
  }
  private bindings(row: Row) {
    return {
      ...(JSON.parse(row.inputs) as Record<string, string>),
      taskId: row.task_id ?? '',
      cursor: row.cursor,
    };
  }
  private async unattended(
    adapter: Adapter,
    operation: string,
    bindings: Record<string, string>,
    signal: AbortSignal,
  ) {
    if (adapter.adapter.markUnattended)
      await adapter.invoke('markUnattended', bindings, signal);
    return adapter.invoke(operation, bindings, signal);
  }
  started(stepId: string) {
    return !!this.row(stepId);
  }
  owns(itemId: string) {
    return !!this.db
      .prepare(
        "SELECT 1 FROM inbox_items WHERE id=? AND json_extract(binding,'$.owner')='workflow-adapter'",
      )
      .get(itemId);
  }
  async cancelRun(runId: string, operator: boolean, signal: AbortSignal) {
    const rows = this.db
      .prepare(
        "SELECT * FROM external_workflow_tasks WHERE run_id=? AND state NOT IN ('passed','failed','cancelled')",
      )
      .all(runId) as Row[];
    for (const row of rows) {
      if (!row.task_id)
        throw new SessionError(
          'invalid-request',
          'Inspect the uncertain external start before cancelling.',
        );
      const adapter = await this.load(row.step_id, row.adapter, signal);
      if (adapter.digest !== row.digest)
        throw new SessionError(
          'invalid-request',
          'Review the changed adapter before cancelling.',
        );
      if (!adapter.adapter.cancel)
        throw new SessionError(
          'invalid-request',
          'This adapter has no cancel command. Cancel the task in the source system.',
        );
      if (!operator) {
        this.log(row.step_id, 'host', 'Denied human-only cancellation.');
        throw new SessionError(
          'invalid-request',
          'human-only: Cancel this external task from the desktop.',
        );
      }
      const claimed = this.db
        .prepare(
          "UPDATE external_workflow_tasks SET state='cancelling' WHERE step_id=? AND state=? AND state<>'cancelling' AND delivery NOT IN ('sending','uncertain')",
        )
        .run(row.step_id, row.state);
      if (!claimed.changes)
        throw new SessionError(
          'invalid-request',
          'An external action is in progress or needs reconciliation. Check the source system before cancelling.',
        );
      this.log(
        row.step_id,
        'operator',
        'Requested cancellation for ' + row.task_id,
      );
      const reply = await adapter.invoke(
        'cancel',
        this.bindings(row),
        signal,
        true,
      );
      if (field(reply, 'cancelled') !== true)
        throw new SessionError(
          'invalid-request',
          'External cancellation is unconfirmed. Review the source system.',
        );
      this.db
        .prepare(
          "UPDATE external_workflow_tasks SET state='cancelled',result=? WHERE step_id=?",
        )
        .run(
          JSON.stringify({
            summary: 'Cancelled by the operator.',
            outputs: {},
          }),
          row.step_id,
        );
      new BranchLeaseStore(this.db).releaseOwner({
        kind: 'external-task',
        id: row.step_id,
      });
      if (row.inbox_id) {
        const item = this.inbox.externalItem(
          deterministicId('workflow-adapter:' + row.adapter),
          row.inbox_id,
        );
        if (item) this.inbox.cancelExternal(item);
      }
    }
  }
  async answer(
    itemId: string,
    option: string,
    note: string,
    operator: boolean,
    signal: AbortSignal,
  ) {
    const row = this.db
      .prepare('SELECT * FROM external_workflow_tasks WHERE inbox_id=?')
      .get(itemId) as Row | undefined;
    if (!row) throw Error('The adapter question is unavailable.');
    if (!operator) {
      this.log(row.step_id, 'host', 'Denied human-only response.');
      throw Error(
        'human-only: Answer this external question from the desktop Inbox.',
      );
    }
    if (['passed', 'failed', 'cancelled', 'cancelling'].includes(row.state))
      throw Error('The external task is no longer awaiting this response.');
    if (!row.question)
      throw Error('Review the external task before continuing.');
    const q = externalTaskQuestionSchema.parse(JSON.parse(row.question));
    if (!q.actions.includes(option))
      throw Error('Choose a currently offered action.');
    if (
      q.id === 'unknown-state' &&
      option === 'Acknowledge' &&
      row.state === 'unknown'
    ) {
      this.log(row.step_id, 'operator', 'Acknowledged unknown state.');
      return;
    }
    if (
      !row.task_id &&
      row.state === 'uncertain' &&
      q.id === 'unconfirmed-start'
    ) {
      if (option === 'Attach existing task') {
        const taskId = simple(note);
        const approved = await loadExternalAdapter(
          this.root,
          row.adapter,
          signal,
        );
        if (approved.digest !== row.digest)
          throw Error('The approved adapter has changed.');
        this.db
          .prepare(
            "UPDATE external_workflow_tasks SET task_id=?,state='running' WHERE step_id=? AND state='uncertain' AND task_id IS NULL",
          )
          .run(taskId, row.step_id);
        this.log(
          row.step_id,
          'operator',
          'Linked inspected external task ' + taskId,
        );
      } else if (option === 'Confirm no task exists') {
        this.db
          .prepare(
            "UPDATE external_workflow_tasks SET state='failed',result=? WHERE step_id=? AND state='uncertain' AND task_id IS NULL",
          )
          .run(
            JSON.stringify({
              summary: 'The operator confirmed that no external task exists.',
              outputs: {},
            }),
            row.step_id,
          );
        new BranchLeaseStore(this.db).releaseOwner({
          kind: 'external-task',
          id: row.step_id,
        });
        this.log(
          row.step_id,
          'operator',
          'Confirmed that no external task was started.',
        );
      }
      return;
    }
    if (!row.task_id)
      throw Error('Review the external task before continuing.');
    const receipt = JSON.stringify([q.id, q.revision, option, note]);
    if (row.delivery === 'sent' && row.result === receipt) return;
    const adapter = await this.load(row.step_id, row.adapter, signal);
    if (
      adapter.digest !== row.digest ||
      !Object.hasOwn(adapter.adapter.answers, option)
    )
      throw Error('The adapter or permitted action changed.');
    if (
      note.length &&
      !adapter.adapter.answers[option]!.argv.some(
        arg => arg.includes('<answer>') || arg.includes('<answerJson>'),
      )
    )
      throw Error('This response command does not accept a comment.');
    const bindings = this.bindings(row);
    const live = readQuestion(
      await this.unattended(adapter, 'question', bindings, signal),
    );
    if (JSON.stringify(live) !== JSON.stringify(q))
      throw Error(
        'The external question changed. Wait for the current question.',
      );
    const locked = this.db
      .prepare(
        "UPDATE external_workflow_tasks SET delivery='sending' WHERE step_id=? AND inbox_id=? AND delivery='pending' AND state NOT IN ('cancelling','cancelled','passed','failed')",
      )
      .run(row.step_id, itemId);
    if (!locked.changes)
      throw Error(
        'The previous response is already in progress or requires reconciliation.',
      );
    this.log(row.step_id, 'operator', receipt);
    this.pendingAnswers.add(row.step_id);
    try {
      const response = await adapter.invoke(
        'answer:' + option,
        {
          ...bindings,
          questionId: q.id,
          revision: q.revision,
          option,
          answer: note,
          answerJson: JSON.stringify(note),
        },
        signal,
        true,
      );
      if (field(response, 'accepted') === false) {
        this.db
          .prepare(
            "UPDATE external_workflow_tasks SET delivery='pending' WHERE step_id=?",
          )
          .run(row.step_id);
        throw Error(
          String(
            field(response, 'reason') ??
              'The external system rejected the response.',
          ),
        );
      }
      this.db
        .prepare(
          "UPDATE external_workflow_tasks SET delivery='sent', result=?,last_error=NULL WHERE step_id=?",
        )
        .run(receipt, row.step_id);
    } catch (error) {
      const detail = redactLogMessage(
        error instanceof Error ? error.message : 'Adapter response failed.',
      ).slice(0, 1000);
      this.db
        .prepare(
          'UPDATE external_workflow_tasks SET last_error=? WHERE step_id=?',
        )
        .run(detail, row.step_id);
      this.inbox.externalFailure(itemId, detail);
      this.log(row.step_id, 'operator', detail);
      throw Error(detail);
    } finally {
      this.pendingAnswers.delete(row.step_id);
    }
  }
  private async post(
    row: Row,
    q: ExternalTaskQuestion,
    sessionId: string | null,
    signal: AbortSignal,
  ) {
    const device = deterministicId('workflow-adapter:' + row.adapter);
    const item = await this.inbox.postExternal(
      device,
      row.adapter,
      externalInboxPostSchema.parse({
        title: q.title,
        body: q.body,
        actions: q.actions,
        source: row.adapter,
        sessionId: sessionId ?? undefined,
        idempotencyKey: digest(JSON.stringify([row.step_id, row.task_id, q])),
      }),
      () => !signal.aborted,
      'inbox',
      'workflow-adapter',
    );
    if (typeof item === 'string')
      throw Error('Cannot post the adapter question: ' + item);
    if (row.inbox_id !== item.id) {
      if (row.inbox_id) {
        const old = this.inbox.externalItem(device, row.inbox_id);
        if (old) this.inbox.cancelExternal(old);
      }
      this.db
        .prepare(
          "UPDATE external_workflow_tasks SET inbox_id=?,question=?,delivery='pending',result=NULL WHERE step_id=?",
        )
        .run(item.id, JSON.stringify(q), row.step_id);
      this.log(
        row.step_id,
        'adapter',
        'Waiting for question ' + q.id + ' revision ' + q.revision,
      );
    }
  }
  async execute(execution: StepExecution): Promise<StepOutcome> {
    const { run, step, definition, signal } = execution;
    const mapping = definition.external_task;
    if (!mapping)
      return hostResult(
        execution,
        'blocked',
        'Choose an external task adapter.',
      );
    const owner = {
      kind: 'external-task' as const,
      id: step.id,
      label: step.name,
    };
    const leases = new BranchLeaseStore(this.db);
    const deadline =
      Date.parse(step.startedAt ?? execution.now().toISOString()) +
      (parseDurationMs(definition.timeout) ?? 900000);
    const resolveInput = (field: string, value: string, limit: number, allowEmpty = false) => {
      try {
        return renderChildTemplate(value, execution, mapping.item, 0, limit, {
          allowEmpty,
          values: {
            'topic.notes': () => this.topic(run.sessionId),
            'spec.path': () => run.specPath,
            'repo.directory': () => run.directory,
          },
        });
      } catch (error) {
        throw Error(`Invalid external_task.${field}: ${error instanceof Error ? error.message : 'Template expansion failed.'}`);
      }
    };
    try {
      const loaded = await this.load(step.id, mapping.adapter, signal);
      const a = loaded.adapter;
      if (a.effect !== 'local' && definition.effect !== 'external')
        throw Error(
          'An externally effective adapter requires effect: external and its upstream gates.',
        );
      if (a.effect === 'push' && !mapping.branch)
        throw Error(
          'A push adapter requires the destination branch before start.',
        );
      let row = this.row(step.id);
      if (row && row.digest !== loaded.digest)
        throw Error(
          'The pinned adapter changed. Reconcile this task before continuing.',
        );
      if (!row) {
        const logicalKey = JSON.stringify([
          run.id,
          step.name,
          step.iteration ?? 0,
        ]);
        if (
          this.db
            .prepare(
              'SELECT 1 FROM external_workflow_tasks WHERE logical_key=?',
            )
            .get(logicalKey)
        )
          throw Error(
            'This logical step already started an external task. Reconcile it before retrying.',
          );
        const { inputs, branch = '' } = externalTaskStepSchema.parse({
          ...mapping,
          inputs: Object.fromEntries(
            Object.entries(mapping.inputs).map(([key, value]) => [
              key,
              resolveInput(`inputs.${key}`, value, 8192, true),
            ]),
          ),
          branch: mapping.branch === undefined ? undefined : resolveInput('branch', mapping.branch, 255),
        });
        if (
          Object.values(inputs).some(value => redactLogMessage(value) !== value)
        )
          throw Error(
            'Adapter inputs must not contain inline credentials. Configure credential access in the approved external tool.',
          );
        const bindings = {
          ...inputs,
          branch,
          repoDirectory: run.directory,
          specPath: run.specPath,
        };
        while (
          Number(
            this.db
              .prepare(
                "SELECT count(*) AS n FROM external_workflow_tasks WHERE state NOT IN ('passed','failed','cancelled')",
              )
              .get()?.n,
          ) >= this.maxActive
        ) {
          if (Date.now() >= deadline)
            throw Error('The external task capacity wait timed out.');
          await delay(1000, undefined, { signal });
        }
        this.transact(() => {
          if (branch)
            leases.acquire(targetForBranch(run.directory, branch), owner);
          this.db
            .prepare(
              "INSERT INTO external_workflow_tasks(step_id,logical_key,run_id,adapter,digest,inputs,state) VALUES(?,?,?,?,?,?,'starting')",
            )
            .run(
              step.id,
              logicalKey,
              run.id,
              mapping.adapter,
              loaded.digest,
              JSON.stringify(bindings),
            );
          this.log(step.id, 'host', 'Starting task with the approved adapter.');
        });
        try {
          const response = await this.unattended(
            loaded,
            'start',
            bindings,
            signal,
          );
          const id = simple(field(response, a.taskId));
          this.db
            .prepare(
              "UPDATE external_workflow_tasks SET task_id=?,state='running' WHERE step_id=?",
            )
            .run(id, step.id);
        } catch (error) {
          if (signal.aborted) throw error;
          this.log(
            step.id,
            'host',
            error instanceof Error
              ? error.message
              : 'Start result is uncertain.',
          );
        }
        row = this.row(step.id)!;
      }
      if (!row.task_id && !row.result) {
        this.db
          .prepare(
            "UPDATE external_workflow_tasks SET state='uncertain' WHERE step_id=?",
          )
          .run(step.id);
        await this.post(
          row,
          {
            id: 'unconfirmed-start',
            revision: row.digest,
            title: 'Reconcile external task start',
            body: 'Check the source system. To attach an existing task, enter its exact ID in the comment.',
            actions: ['Attach existing task', 'Confirm no task exists'],
          },
          run.sessionId,
          signal,
        );
        do {
          await delay(1000, undefined, { signal });
          row = this.row(step.id)!;
        } while (!row.task_id && !row.result && !signal.aborted);
      }
      if (row.result && ['passed', 'failed', 'cancelled'].includes(row.state)) {
        const saved = JSON.parse(row.result);
        return hostResult(
          execution,
          row.state === 'passed' ? 'pass' : 'fail',
          saved.summary,
          saved.outputs,
          await this.evidence(execution),
        );
      }
      while (!signal.aborted) {
        if (Date.now() >= deadline)
          throw Error(
            'External task wait timed out. The external task may still be running.',
          );
        const bindings = this.bindings(row);
        const json = await this.unattended(
          loaded,
          a.wait ? 'wait' : 'status',
          bindings,
          signal,
        );
        const saved = this.row(step.id)!;
        if (this.pendingAnswers.has(step.id)) {
          await delay(a.pollMs, undefined, { signal });
          continue;
        }
        if (saved.state === 'cancelling' || saved.state === 'cancelled') {
          await delay(1000, undefined, { signal });
          continue;
        }
        const raw = simple(field(json, a.state));
        const state = Object.hasOwn(a.states, raw) ? a.states[raw] : 'unknown';
        const nextCursor = a.cursor ? field(json, a.cursor) : undefined;
        if (state === 'passed' || state === 'failed' || state === 'cancelled') {
          const result = a.result
            ? await this.unattended(loaded, 'result', bindings, signal)
            : json;
          const mapped = Object.fromEntries(
            Object.entries(a.outputs).map(([k, path]) => {
              const value = field(result, path);
              if (value === undefined)
                throw Error('Missing adapter output ' + k + '.');
              return [
                k,
                typeof value === 'string' ? value : JSON.stringify(value),
              ];
            }),
          );
          const parsed = parseStepOutputs(JSON.stringify(mapped), []);
          if (parsed.note) throw Error(parsed.note);
          const summary = 'External task ' + row.task_id + ' ' + state + '.';
          this.transact(() => {
            this.db
              .prepare(
                'UPDATE external_workflow_tasks SET state=?,result=? WHERE step_id=?',
              )
              .run(
                state,
                JSON.stringify({ summary, outputs: parsed.outputs }),
                step.id,
              );
            leases.releaseOwner(owner);
          });
          if (saved.inbox_id && saved.delivery !== 'sent') {
            const item = this.inbox.externalItem(
              deterministicId('workflow-adapter:' + saved.adapter),
              saved.inbox_id,
            );
            if (item) this.inbox.cancelExternal(item);
          }
          this.log(step.id, 'adapter', summary);
          return hostResult(
            execution,
            state === 'passed' ? 'pass' : 'fail',
            summary,
            parsed.outputs,
            await this.evidence(execution),
          );
        }
        if (state === 'human' && a.question) {
          const q = readQuestion(
            await this.unattended(loaded, 'question', bindings, signal),
          );
          if (q.actions.some(action => !Object.hasOwn(a.answers, action)))
            throw Error(
              'The adapter offered an action without an approved response command.',
            );
          await this.post(row, q, run.sessionId, signal);
        } else if (state === 'unknown' || state === 'human') {
          await this.post(
            row,
            {
              id: 'unknown-state',
              revision: digest(raw),
              title: 'Review external task state',
              body:
                'Task ' +
                row.task_id +
                ' reported ' +
                redactLogMessage(raw) +
                '. Review it in the external system.',
              actions: ['Acknowledge'],
            },
            run.sessionId,
            signal,
          );
        }
        if (row.state !== state || !execution.step.externalTask) {
          const current = execution.step.externalTask;
          if (!current || current.state !== state) {
            const progress = {
              taskId: row.task_id!,
              state: state!,
              updatedAt: execution.now().toISOString(),
            };
            execution.saveExternalTask?.(progress);
            execution.step = { ...execution.step, externalTask: progress };
          }
          if (row.state !== state)
            this.log(step.id, 'adapter', 'Task state: ' + raw);
        }
        this.db
          .prepare(
            'UPDATE external_workflow_tasks SET state=?,cursor=? WHERE step_id=?',
          )
          .run(
            state!,
            nextCursor == null ? row.cursor : simple(nextCursor),
            step.id,
          );
        await delay(a.pollMs, undefined, { signal });
        row = this.row(step.id)!;
      }
      return { kind: 'interrupted' };
    } catch (error) {
      if (signal.aborted) return { kind: 'interrupted' };
      const detail = redactLogMessage(
        error instanceof Error ? error.message : 'External task failed.',
      ).slice(0, 1000);
      this.log(step.id, 'host', detail);
      return hostResult(
        execution,
        'blocked',
        detail,
        {},
        await this.evidence(execution),
      );
    }
  }
}
